import nodemailer from 'nodemailer';

class EmailService {
  constructor() {
    this.transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: process.env.SMTP_PORT,
      secure: false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });
  }

  /** True when SMTP settings are present. Tests and fresh installs run without email. */
  get enabled() {
    return Boolean(process.env.SMTP_HOST);
  }

  /** Every email goes through here, so nothing is sent unless SMTP is configured. */
  async send(mailOptions) {
    if (!this.enabled) {
      throw new Error('Email is not configured (SMTP_HOST is empty)');
    }
    return this.transporter.sendMail(mailOptions);
  }

  /**
   * Invitation or admin-issued reset link.
   * kind: 'invite' (new account, 7 days) or 'reset' (existing account, 24 hours)
   */
  async sendAccountLinkEmail({ email, firstName, link, kind, roleLabel, schoolName }) {
    const isInvite = kind === 'invite';
    const heading = isInvite ? 'You’re invited to Edulens LMS' : 'Reset your Edulens password';
    const intro = isInvite
      ? `You’ve been added to Edulens LMS as <strong>${roleLabel}</strong>${schoolName ? ` at <strong>${schoolName}</strong>` : ''}. Choose a password to activate your account.`
      : 'An administrator sent you a link to choose a new password.';

    return this.send({
      from: `"${process.env.FROM_NAME}" <${process.env.FROM_EMAIL}>`,
      to: email,
      subject: isInvite ? 'Your Edulens LMS invitation' : 'Reset your Edulens LMS password',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #4F46E5;">${heading}</h2>
          <p>Hi ${firstName},</p>
          <p>${intro}</p>
          <a href="${link}"
             style="display: inline-block; padding: 10px 20px; background-color: #4F46E5; color: white; text-decoration: none; border-radius: 6px;">
            ${isInvite ? 'Set up my account' : 'Choose a new password'}
          </a>
          <p>This link expires in ${isInvite ? '7 days' : '24 hours'}.</p>
          <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 20px 0;">
          <p style="color: #666; font-size: 12px;">Edulens LMS - Empowering Teachers, Inspiring Learners</p>
        </div>
      `
    });
  }

  async sendPasswordResetEmail(email, resetToken) {
    const resetUrl = `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}`;
    
    const mailOptions = {
      from: `"${process.env.FROM_NAME}" <${process.env.FROM_EMAIL}>`,
      to: email,
      subject: 'Password Reset Request - Edulens LMS',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #4F46E5;">Password Reset Request</h2>
          <p>You have requested to reset your password for Edulens LMS.</p>
          <p>Click the link below to reset your password:</p>
          <a href="${resetUrl}" 
             style="display: inline-block; padding: 10px 20px; background-color: #4F46E5; color: white; text-decoration: none; border-radius: 5px;">
            Reset Password
          </a>
          <p>This link will expire in 1 hour.</p>
          <p>If you didn't request this, please ignore this email.</p>
          <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 20px 0;">
          <p style="color: #666; font-size: 12px;">
            Edulens LMS - Empowering Teachers, Inspiring Learners
          </p>
        </div>
      `
    };

    try {
      await this.send(mailOptions);
      return true;
    } catch (error) {
      console.error('Error sending password reset email:', error);
      throw error;
    }
  }

  /** Tells a user their password was changed, so they notice if it wasn't them. */
  async sendPasswordChangedEmail(email, firstName) {
    const name = String(firstName ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
    return this.send({
      from: `"${process.env.FROM_NAME}" <${process.env.FROM_EMAIL}>`,
      to: email,
      subject: 'Your Edulens password was changed',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <p>Hi ${name},</p>
          <p>The password for your Edulens LMS account was just changed, and any other devices were signed out.</p>
          <p>If this wasn't you, reset your password from the sign-in page straight away and tell your school administrator.</p>
          <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 20px 0;">
          <p style="color: #666; font-size: 12px;">Edulens LMS - Empowering Teachers, Inspiring Learners</p>
        </div>`,
    });
  }
}

export default new EmailService();