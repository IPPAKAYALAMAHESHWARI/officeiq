const express = require("express");
const router = express.Router();
const db = require("../config/db");

const query = (sql, params = []) =>
    db.promise().query(sql, params).then(([rows]) => rows);

let migrationPromise;

async function migrate() {
    if (!migrationPromise) {
        migrationPromise = (async () => {
            const additions = [
                ["communication_members", "last_read_message_id",
                    "BIGINT NULL"],
                ["communication_messages", "attachment_name",
                    "VARCHAR(255) NULL"],
                ["communication_messages", "attachment_mime",
                    "VARCHAR(100) NULL"],
                ["communication_messages", "attachment_data",
                    "LONGTEXT NULL"]
            ];

            for (const [table, column, definition] of additions) {
                const exists = await query(
                    `SELECT COUNT(*) AS total
                     FROM information_schema.COLUMNS
                     WHERE TABLE_SCHEMA = DATABASE()
                     AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
                    [table, column]
                );

                if (!exists[0].total) {
                    await query(
                        `ALTER TABLE \`${table}\`
                         ADD COLUMN \`${column}\` ${definition}`
                    );
                }
            }
        })().catch(err => {
            migrationPromise = null;
            throw err;
        });
    }
    return migrationPromise;
}

router.use(async (req, res, next) => {
    try {
        await migrate();
        if (!req.user || !req.user.employee_id) {
            return res.status(401).json({ error: "Login required" });
        }
        next();
    } catch (err) {
        console.error("Communication migration:", err);
        res.status(500).json({ error: "Communication database setup failed" });
    }
});

async function isMember(conversationId, employeeId) {
    const rows = await query(
        `SELECT 1 FROM communication_members
         WHERE conversation_id = ? AND employee_id = ?`,
        [conversationId, employeeId]
    );
    return rows.length > 0;
}

// Contacts
router.get("/contacts", async (req, res) => {
    try {
        const rows = await query(
            `SELECT e.employee_id, e.name, e.email, e.department,
                    e.designation, u.role
             FROM employees e
             INNER JOIN users u ON u.employee_id = e.employee_id
             WHERE e.status = 'Active'
               AND u.role IN ('Admin','HR','Manager','Employee')
               AND e.employee_id <> ?
             ORDER BY e.name`,
            [req.user.employee_id]
        );
        res.json(rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Unable to load contacts" });
    }
});

// Conversation list
router.get("/conversations", async (req, res) => {
    try {
        const rows = await query(
            `SELECT c.id, c.conversation_type, c.name, c.created_at,
                    m.last_read_message_id,
                    (SELECT COUNT(*) FROM communication_messages unread
                     WHERE unread.conversation_id = c.id
                       AND unread.id > COALESCE(m.last_read_message_id, 0)
                       AND unread.sender_id <> ?) AS unread_count,
                    (SELECT msg.body FROM communication_messages msg
                     WHERE msg.conversation_id = c.id
                     ORDER BY msg.id DESC LIMIT 1) AS last_message,
                    (SELECT msg.created_at FROM communication_messages msg
                     WHERE msg.conversation_id = c.id
                     ORDER BY msg.id DESC LIMIT 1) AS last_message_at,
                    (SELECT e.name
                     FROM communication_members other_member
                     JOIN employees e
                       ON e.employee_id = other_member.employee_id
                     WHERE other_member.conversation_id = c.id
                       AND other_member.employee_id <> ?
                     LIMIT 1) AS other_name
             FROM communication_conversations c
             JOIN communication_members m ON m.conversation_id = c.id
             WHERE m.employee_id = ?
             ORDER BY COALESCE(last_message_at, c.created_at) DESC`,
            [req.user.employee_id, req.user.employee_id, req.user.employee_id]
        );

        res.json(rows.map(c => ({
            ...c,
            display_name: c.conversation_type === "direct"
                ? (c.other_name || c.name || "Employee")
                : (c.name || "Group")
        })));
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Unable to load conversations" });
    }
});

// Start or reopen a private chat
router.post("/direct", async (req, res) => {
    try {
        const me = req.user.employee_id;
        const other = String(req.body.employee_id || "");

        if (!other || other === me) {
            return res.status(400).json({ error: "Select another employee" });
        }

        const employee = await query(
            "SELECT employee_id FROM employees WHERE employee_id = ? AND status = 'Active'",
            [other]
        );
        if (!employee.length) {
            return res.status(404).json({ error: "Employee not found" });
        }

        const existing = await query(
            `SELECT c.id
             FROM communication_conversations c
             JOIN communication_members a ON a.conversation_id = c.id
             JOIN communication_members b ON b.conversation_id = c.id
             WHERE c.conversation_type = 'direct'
               AND a.employee_id = ? AND b.employee_id = ?
             LIMIT 1`,
            [me, other]
        );

        if (existing.length) {
            return res.json({ id: existing[0].id });
        }

        const result = await query(
            `INSERT INTO communication_conversations
             (conversation_type, name, created_by)
             VALUES ('direct', NULL, ?)`,
            [me]
        );

        await query(
            `INSERT INTO communication_members
             (conversation_id, employee_id) VALUES (?, ?), (?, ?)`,
            [result.insertId, me, result.insertId, other]
        );

        res.status(201).json({ id: result.insertId });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Unable to start chat" });
    }
});

// Create group, department or project discussion
router.post("/groups", async (req, res) => {
    try {
        const me = req.user.employee_id;
        const name = String(req.body.name || "").trim();
        const type = String(req.body.type || "group");
        const allowed = ["group", "department", "project"];

        if (!name || !allowed.includes(type)) {
            return res.status(400).json({ error: "Enter a valid group name and type" });
        }

        let ids = Array.isArray(req.body.employee_ids)
            ? req.body.employee_ids.map(String)
            : [];

        ids = [...new Set([me, ...ids])];

        if (ids.length < 2) {
            return res.status(400).json({ error: "Select at least one other employee" });
        }

        const placeholders = ids.map(() => "?").join(",");
        const valid = await query(
            `SELECT employee_id FROM employees
             WHERE status = 'Active' AND employee_id IN (${placeholders})`,
            ids
        );

        if (valid.length !== ids.length) {
            return res.status(400).json({ error: "One or more employees are invalid" });
        }

        const result = await query(
            `INSERT INTO communication_conversations
             (conversation_type, name, created_by)
             VALUES ('group', ?, ?)`,
            [`${type === "group" ? "" : `[${type.toUpperCase()}] `}${name}`, me]
        );

        const values = ids.map(() => "(?, ?)").join(",");
        const params = ids.flatMap(id => [result.insertId, id]);

        await query(
            `INSERT INTO communication_members (conversation_id, employee_id)
             VALUES ${values}`,
            params
        );

        res.status(201).json({ id: result.insertId });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Unable to create group" });
    }
});

// Load message history
router.get("/:id/messages", async (req, res) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id < 1 ||
            !(await isMember(id, req.user.employee_id))) {
            return res.status(403).json({ error: "Conversation access denied" });
        }

        const rows = await query(
            `SELECT m.id, m.sender_id, m.body, m.created_at,
                    m.attachment_name, m.attachment_mime,
                    CASE WHEN m.sender_id = ? THEN 'me' ELSE e.name END AS sender_name
             FROM communication_messages m
             JOIN employees e ON e.employee_id = m.sender_id
             WHERE m.conversation_id = ?
             ORDER BY m.id ASC
             LIMIT 300`,
            [req.user.employee_id, id]
        );

        res.json(rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Unable to load messages" });
    }
});

// Send message or attachment
router.post("/:id/messages", async (req, res) => {
    try {
        const id = Number(req.params.id);
        const me = req.user.employee_id;
        const body = String(req.body.body || "").trim();
        const attachment = req.body.attachment;

        if (!Number.isInteger(id) || id < 1 ||
            !(await isMember(id, me))) {
            return res.status(403).json({ error: "Conversation access denied" });
        }

        let attachmentName = null;
        let attachmentMime = null;
        let attachmentData = null;

        if (attachment && attachment.data) {
            const data = String(attachment.data);
            const base64 = data.replace(/^data:[^;]+;base64,/, "");

            if (base64.length > 4 * 1024 * 1024) {
                return res.status(413).json({ error: "File must be smaller than 3 MB" });
            }

            attachmentName = String(attachment.name || "attachment").slice(0, 255);
            attachmentMime = String(attachment.mime || "application/octet-stream").slice(0, 100);
            attachmentData = base64;
        }

        if (!body && !attachmentData) {
            return res.status(400).json({ error: "Enter a message or select a file" });
        }

        const result = await query(
            `INSERT INTO communication_messages
             (conversation_id, sender_id, body, attachment_name,
              attachment_mime, attachment_data)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [id, me, body || "Shared an attachment",
             attachmentName, attachmentMime, attachmentData]
        );

        res.status(201).json({ id: result.insertId });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Unable to send message" });
    }
});

// Mark conversation as read
router.post("/:id/read", async (req, res) => {
    try {
        const id = Number(req.params.id);
        const me = req.user.employee_id;

        if (!(await isMember(id, me))) {
            return res.status(403).json({ error: "Conversation access denied" });
        }

        const latest = await query(
            "SELECT MAX(id) AS latest FROM communication_messages WHERE conversation_id = ?",
            [id]
        );

        await query(
            `UPDATE communication_members
             SET last_read_message_id = ?
             WHERE conversation_id = ? AND employee_id = ?`,
            [latest[0].latest || 0, id, me]
        );

        res.json({ success: true });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Unable to update read status" });
    }
});

// Download an attachment only if the employee belongs to the conversation
router.get("/attachment/:messageId", async (req, res) => {
    try {
        const rows = await query(
            `SELECT m.attachment_name, m.attachment_mime, m.attachment_data
             FROM communication_messages m
             JOIN communication_members cm
               ON cm.conversation_id = m.conversation_id
             WHERE m.id = ? AND cm.employee_id = ?`,
            [req.params.messageId, req.user.employee_id]
        );

        if (!rows.length || !rows[0].attachment_data) {
            return res.status(404).json({ error: "Attachment not found" });
        }

        const file = rows[0];
        const safeName = file.attachment_name.replace(/["\r\n]/g, "_");
        res.setHeader("Content-Type", file.attachment_mime);
        res.setHeader("Content-Disposition", `attachment; filename="${safeName}"`);
        res.send(Buffer.from(file.attachment_data, "base64"));
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Unable to download attachment" });
    }
});

module.exports = router;
