// Check whether the logged-in user's role is permitted
const authorizeRole = (...allowedRoles) => {
    return (req, res, next) => {
        if (!req.user || !req.user.role) {
            return res.status(401).json({
                error: "Authentication required"
            });
        }

        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                error: "Access denied. You do not have permission."
            });
        }

        next();
    };
};

module.exports = authorizeRole;
