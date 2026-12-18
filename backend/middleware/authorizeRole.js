// Check whether the logged-in user's role is permitted
const authorizeRole = (...allowedRoles) => {
    return (req, res, next) => {
        const role = String(req.user?.role || "").trim().toLowerCase();

        const permitted = allowedRoles.some(
            allowed => allowed.toLowerCase() === role
        );

        if (!req.user || !role) {
            return res.status(401).json({
                error: "Authentication required"
            });
        }

        if (!permitted) {
            console.error("ROLE ACCESS DENIED:", {
                method: req.method,
                path: req.originalUrl,
                user: req.user.employee_id,
                actualRole: req.user.role,
                allowedRoles
            });

            return res.status(403).json({
                error: "Access denied. You do not have permission."
            });
        }

        next();
    };
};

module.exports = authorizeRole;
