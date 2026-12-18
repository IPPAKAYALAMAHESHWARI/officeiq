const express = require("express");
const router = express.Router();
const db = require("../config/db");

// View payroll
router.get("/", (req, res) => {
    const role = req.user.role;
    const employeeId = req.user.employee_id;

    let sql = `
        SELECT p.*, e.name, e.department
        FROM payroll p
        JOIN employees e ON p.employee_id = e.employee_id
        JOIN users u ON p.employee_id = u.employee_id
    `;

    let params = [];

    if (role === "Admin") {
        sql += " WHERE u.role IN ('HR', 'Manager', 'Employee')";
    } else {
        sql += " WHERE p.employee_id = ?";
        params.push(employeeId);
    }

    sql += " ORDER BY p.created_at DESC";

    db.query(sql, params, (err, results) => {
        if (err) {
            return res.status(500).json({
                error: "Unable to fetch payroll records"
            });
        }
        res.json(results);
    });
});

// Only Admin can create payroll
router.post("/", (req, res) => {
    if (req.user.role !== "Admin") {
        return res.status(403).json({
            error: "Only Admin can credit payroll"
        });
    }

    const {
        employee_id,
        basic_salary,
        allowances,
        deductions,
        payment_month
    } = req.body;

    if (!employee_id || !basic_salary || !payment_month) {
        return res.status(400).json({
            error: "Employee, basic salary and payment month are required"
        });
    }

    const basic = Number(basic_salary);
    const allowance = Number(allowances ?? 0);
    const deduction = Number(deductions ?? 0);

    if (
        !Number.isFinite(basic) ||
        !Number.isFinite(allowance) ||
        !Number.isFinite(deduction) ||
        basic <= 0 ||
        allowance < 0 ||
        deduction < 0
    ) {
        return res.status(400).json({
            error: "Enter valid salary amounts"
        });
    }

    if (deduction > basic + allowance) {
        return res.status(400).json({
            error: "Deductions cannot exceed gross salary"
        });
    }

    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(payment_month)) {
        return res.status(400).json({
            error: "Select a valid payment month"
        });
    }

    db.query(
        `SELECT e.employee_id, u.role
         FROM employees e
         JOIN users u ON e.employee_id = u.employee_id
         WHERE e.employee_id = ?`,
        [employee_id],
        (err, employees) => {
            if (err) {
                return res.status(500).json({ error: "Database error" });
            }

            if (employees.length === 0) {
                return res.status(404).json({
                    error: "Employee does not exist"
                });
            }

            if (employees[0].role === "Admin") {
                return res.status(403).json({
                    error: "Cannot credit payroll to an Admin account"
                });
            }

            db.query(
                "SELECT id FROM payroll WHERE employee_id = ? AND payment_month = ?",
                [employee_id, payment_month],
                (err, records) => {
                    if (err) {
                        return res.status(500).json({ error: "Database error" });
                    }

                    if (records.length > 0) {
                        return res.status(409).json({
                            error: "Payroll already exists for this employee and month"
                        });
                    }

                    const netSalary = basic + allowance - deduction;

                    db.query(
                        `INSERT INTO payroll
                         (employee_id, basic_salary, allowances, deductions,
                          net_salary, payment_month)
                         VALUES (?, ?, ?, ?, ?, ?)`,
                        [
                            employee_id,
                            basic,
                            allowance,
                            deduction,
                            netSalary,
                            payment_month
                        ],
                        (err, result) => {
                            if (err) {
                                return res.status(500).json({
                                    error: "Unable to create payroll"
                                });
                            }

                            res.status(201).json({
                                message: "Payroll credited successfully!",
                                id: result.insertId,
                                net_salary: netSalary
                            });
                        }
                    );
                }
            );
        }
    );
});

// Only Admin can update payment status
router.put("/:id", (req, res) => {
    if (req.user.role !== "Admin") {
        return res.status(403).json({
            error: "Only Admin can update payment status"
        });
    }

    const id = Number(req.params.id);
    const { payment_status } = req.body;

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: "Invalid payroll ID" });
    }

    if (!["Pending", "Paid"].includes(payment_status)) {
        return res.status(400).json({
            error: "Payment status must be Pending or Paid"
        });
    }

    db.query(
        "UPDATE payroll SET payment_status = ? WHERE id = ?",
        [payment_status, id],
        (err, result) => {
            if (err) {
                return res.status(500).json({
                    error: "Unable to update payment status"
                });
            }

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    error: "Payroll record not found"
                });
            }

            res.json({
                message: "Payment status updated successfully!"
            });
        }
    );
});

// Only Admin can delete payroll
router.delete("/:id", (req, res) => {
    if (req.user.role !== "Admin") {
        return res.status(403).json({
            error: "Only Admin can delete payroll"
        });
    }

    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: "Invalid payroll ID" });
    }

    db.query(
        "DELETE FROM payroll WHERE id = ?",
        [id],
        (err, result) => {
            if (err) {
                return res.status(500).json({
                    error: "Unable to delete payroll record"
                });
            }

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    error: "Payroll record not found"
                });
            }

            res.json({
                message: "Payroll record deleted successfully!"
            });
        }
    );
});

module.exports = router;
