import jwt from 'jsonwebtoken';
import pool from '../config/database.js';

/** Why a token was refused, as an HTTP status and a message for the user. */
export class AuthError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/**
 * Checks a JWT the way every request (and every live connection) is checked: it must
 * verify, and the account must still exist, be active, belong to an active school, and
 * not have changed its password since the token was issued. Returns the decoded user
 * ({ userId, email, role, schoolId }) or throws an AuthError.
 */
export const authenticate = async (token) => {
  if (!token) throw new AuthError(401, 'No token provided');
  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    if (error.name === 'TokenExpiredError') throw new AuthError(401, 'Token expired');
    throw new AuthError(401, 'Invalid token');
  }

  // A security layer that catches deactivated accounts immediately.
  const { rows } = await pool.query(
    `SELECT u.is_active AS user_active, s.is_active AS school_active, u.role,
            EXTRACT(EPOCH FROM u.password_changed_at) AS password_changed_epoch
     FROM users u
     LEFT JOIN schools s ON u.school_id = s.school_id
     WHERE u.user_id = $1`,
    [decoded.userId]
  );
  if (rows.length === 0) throw new AuthError(401, 'User no longer exists');
  const { user_active, school_active, role, password_changed_epoch } = rows[0];

  // Changing or resetting a password invalidates every token issued before it.
  if (password_changed_epoch !== null && decoded.iat < Number(password_changed_epoch)) {
    throw new AuthError(401, 'Session expired. Please sign in again.');
  }
  if (!user_active) throw new AuthError(401, 'Account has been deactivated');
  // Super admins have no school.
  if (role !== 'super_admin' && school_active === false) throw new AuthError(401, 'Your school access has been suspended');
  return decoded;
};

export const protect = (roles = []) => {
  return async (req, res, next) => {
    try {
      const authHeader = req.headers.authorization;
      const token = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
      req.user = await authenticate(token);

      if (roles.length > 0 && !roles.includes(req.user.role)) {
        return res.status(403).json({
          status: 'error',
          message: 'Not authorized to access this resource'
        });
      }
      next();
    } catch (error) {
      if (error instanceof AuthError) {
        return res.status(error.status).json({ status: 'error', message: error.message });
      }
      console.error('Auth middleware error:', error);
      return res.status(500).json({
        status: 'error',
        message: 'Authentication failed'
      });
    }
  };
};

export const requireSuperAdmin = protect(['super_admin']);
export const requireSchoolAdmin = protect(['school_admin']);
export const requireTeacher = protect(['teacher']);
export const requireAdminOrTeacher = protect(['school_admin', 'teacher']);
export const requireParent = protect(['parent']);