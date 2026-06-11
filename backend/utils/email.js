const nodemailer = require("nodemailer");
const logger = require("./logger");

let transporter = null;

const getTransporter = () => {
  if (transporter) return transporter;

  if (!process.env.SMTP_USER) {
    logger.warn("SMTP not configured — email notifications disabled");
    return null;
  }

  transporter = nodemailer.createTransporter({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: parseInt(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_PORT === "465",
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
    tls: { rejectUnauthorized: process.env.NODE_ENV === "production" },
  });

  return transporter;
};

/**
 * Send a generic email
 */
const sendEmail = async ({ to, subject, html, text }) => {
  const t = getTransporter();
  if (!t) return false;

  try {
    const info = await t.sendMail({
      from: `"${process.env.FROM_NAME || "AgriSmart"}" <${process.env.FROM_EMAIL || process.env.SMTP_USER}>`,
      to,
      subject,
      html,
      text: text || html.replace(/<[^>]+>/g, ""),
    });
    logger.info(`Email sent to ${to}: ${info.messageId}`);
    return true;
  } catch (err) {
    logger.error(`Email failed to ${to}:`, err.message);
    return false;
  }
};

/**
 * Send a critical alert email
 */
const sendAlertEmail = async ({ to, alertType, title, message, farmName, sensorId }) => {
  const typeEmoji = { critical: "🚨", warning: "⚠️", info: "ℹ️" };
  const typeColor = { critical: "#ef4444", warning: "#f59e0b", info: "#3b82f6" };
  const emoji = typeEmoji[alertType] || "📢";
  const color = typeColor[alertType] || "#3b82f6";

  const html = `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"></head>
    <body style="font-family:system-ui,sans-serif;background:#f3f4f6;padding:24px;">
      <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.08);">
        <div style="background:linear-gradient(135deg,#0fd4b4,#10e090);padding:24px 32px;text-align:center;">
          <div style="font-size:36px;margin-bottom:8px;">${emoji}</div>
          <h1 style="color:#000;font-size:22px;margin:0;font-weight:900;">AgriSmart Alert</h1>
        </div>
        <div style="padding:32px;">
          <div style="background:${color}10;border:1px solid ${color}30;border-left:4px solid ${color};border-radius:8px;padding:16px;margin-bottom:24px;">
            <h2 style="color:${color};margin:0 0 8px;font-size:18px;">${title}</h2>
            <p style="color:#374151;margin:0;line-height:1.6;">${message}</p>
          </div>
          <table style="width:100%;border-collapse:collapse;">
            <tr><td style="padding:10px 0;border-bottom:1px solid #e5e7eb;color:#6b7280;font-size:13px;width:140px;">Farm</td><td style="padding:10px 0;border-bottom:1px solid #e5e7eb;color:#111827;font-weight:600;font-size:13px;">${farmName || "N/A"}</td></tr>
            <tr><td style="padding:10px 0;border-bottom:1px solid #e5e7eb;color:#6b7280;font-size:13px;">Alert Type</td><td style="padding:10px 0;border-bottom:1px solid #e5e7eb;font-weight:600;font-size:13px;color:${color};text-transform:capitalize;">${alertType}</td></tr>
            ${sensorId ? `<tr><td style="padding:10px 0;color:#6b7280;font-size:13px;">Sensor ID</td><td style="padding:10px 0;color:#111827;font-size:13px;font-family:monospace;">${sensorId}</td></tr>` : ""}
          </table>
          <div style="margin-top:28px;text-align:center;">
            <a href="${process.env.CLIENT_URL || "http://localhost:3000"}/alerts" style="display:inline-block;background:linear-gradient(135deg,#0fd4b4,#10e090);color:#000;font-weight:800;text-decoration:none;padding:12px 28px;border-radius:10px;font-size:14px;">View Dashboard →</a>
          </div>
        </div>
        <div style="padding:16px 32px;background:#f9fafb;text-align:center;font-size:12px;color:#9ca3af;">
          AgriSmart IoT Platform · <a href="${process.env.CLIENT_URL}/unsubscribe" style="color:#9ca3af;">Unsubscribe</a>
        </div>
      </div>
    </body>
    </html>
  `;

  return sendEmail({ to, subject: `${emoji} ${title} — AgriSmart Alert`, html });
};

/**
 * Send welcome email on registration
 */
const sendWelcomeEmail = async ({ to, name }) => {
  const html = `
    <!DOCTYPE html><html><body style="font-family:system-ui,sans-serif;background:#f3f4f6;padding:24px;">
    <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.08);">
      <div style="background:linear-gradient(135deg,#0fd4b4,#10e090);padding:32px;text-align:center;">
        <div style="font-size:48px;margin-bottom:12px;">🌱</div>
        <h1 style="color:#000;font-size:28px;margin:0;font-weight:900;">Welcome to AgriSmart!</h1>
      </div>
      <div style="padding:32px;">
        <p style="color:#374151;font-size:16px;line-height:1.7;">Hi <strong>${name}</strong>,</p>
        <p style="color:#374151;line-height:1.7;">Your account has been created successfully. You're now part of a growing community of smart farmers using data-driven insights to grow more with less.</p>
        <div style="background:#f0fdf4;border:1px solid #86efac;border-radius:12px;padding:20px;margin:24px 0;">
          <h3 style="color:#166534;margin:0 0 12px;">🚀 Get Started</h3>
          <ul style="color:#166534;padding-left:20px;line-height:2;margin:0;">
            <li>Add your first farm in Farm Management</li>
            <li>Connect your IoT sensors via MQTT</li>
            <li>Set irrigation schedules and thresholds</li>
            <li>Monitor everything from your Dashboard</li>
          </ul>
        </div>
        <div style="text-align:center;margin-top:28px;">
          <a href="${process.env.CLIENT_URL || "http://localhost:3000"}/dashboard" style="display:inline-block;background:linear-gradient(135deg,#0fd4b4,#10e090);color:#000;font-weight:800;text-decoration:none;padding:14px 32px;border-radius:12px;font-size:15px;">Go to Dashboard →</a>
        </div>
      </div>
    </div>
    </body></html>
  `;
  return sendEmail({ to, subject: "🌱 Welcome to AgriSmart — Your Smart Farm Awaits!", html });
};

module.exports = { sendEmail, sendAlertEmail, sendWelcomeEmail };
