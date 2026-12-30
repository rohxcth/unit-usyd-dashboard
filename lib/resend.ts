import { Resend } from 'resend'

function getResend() {
  if (!process.env.RESEND_API_KEY) return null
  return new Resend(process.env.RESEND_API_KEY)
}

const FROM = process.env.RESEND_FROM_EMAIL || 'noreply@unitusyd.com'
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'

export async function sendApprovalRequestEmail(to: string[], applicantName: string, applicantEmail: string) {
  const resend = getResend()
  if (!resend) return
  return resend.emails.send({
    from: FROM,
    to,
    subject: `New member request: ${applicantName}`,
    html: `
      <div style="font-family: Inter, sans-serif; max-width: 560px; margin: 0 auto; padding: 32px 24px; background: #fff;">
        <div style="margin-bottom: 24px;">
          <span style="font-size: 13px; font-weight: 600; color: #004D6F; letter-spacing: 0.08em; text-transform: uppercase;">UNIT USYD Portal</span>
        </div>
        <h1 style="font-size: 22px; font-weight: 700; color: #0d1f2a; margin: 0 0 8px;">New member request</h1>
        <p style="color: #4f6b7b; margin: 0 0 24px; line-height: 1.6;">
          <strong style="color: #0d1f2a;">${applicantName}</strong> (${applicantEmail}) has signed up and is waiting for approval to join the portal.
        </p>
        <a href="${APP_URL}/people?tab=approvals" style="display: inline-block; background: #004D6F; color: #fff; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: 600; font-size: 14px;">
          Review request →
        </a>
      </div>
    `,
  })
}

export async function sendApprovalResultEmail(to: string, name: string, approved: boolean) {
  const resend = getResend()
  if (!resend) return
  return resend.emails.send({
    from: FROM,
    to: [to],
    subject: approved ? 'You\'ve been approved — UNIT USYD Portal' : 'Your portal request was not approved',
    html: `
      <div style="font-family: Inter, sans-serif; max-width: 560px; margin: 0 auto; padding: 32px 24px; background: #fff;">
        <div style="margin-bottom: 24px;">
          <span style="font-size: 13px; font-weight: 600; color: #004D6F; letter-spacing: 0.08em; text-transform: uppercase;">UNIT USYD Portal</span>
        </div>
        <h1 style="font-size: 22px; font-weight: 700; color: #0d1f2a; margin: 0 0 8px;">
          ${approved ? 'Welcome to the portal, ' + name + '! 🎉' : 'Portal access update'}
        </h1>
        <p style="color: #4f6b7b; margin: 0 0 24px; line-height: 1.6;">
          ${approved
            ? 'Your request to join the UNIT USYD exec portal has been approved. You can now sign in and access the portal.'
            : 'Unfortunately, your request to join the UNIT USYD exec portal was not approved at this time. Please reach out to the president or VP Operations if you believe this is an error.'
          }
        </p>
        ${approved ? `<a href="${APP_URL}/login" style="display: inline-block; background: #004D6F; color: #fff; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: 600; font-size: 14px;">Go to portal →</a>` : ''}
      </div>
    `,
  })
}

export async function sendTaskAssignedEmail(to: string, assigneeName: string, taskTitle: string, assignerName: string, dueDate: string | null, notes: string | null) {
  const resend = getResend()
  if (!resend) return
  return resend.emails.send({
    from: FROM,
    to: [to],
    subject: `Task assigned: ${taskTitle}`,
    html: `
      <div style="font-family: Inter, sans-serif; max-width: 560px; margin: 0 auto; padding: 32px 24px; background: #fff;">
        <div style="margin-bottom: 24px;">
          <span style="font-size: 13px; font-weight: 600; color: #004D6F; letter-spacing: 0.08em; text-transform: uppercase;">UNIT USYD Portal</span>
        </div>
        <h1 style="font-size: 22px; font-weight: 700; color: #0d1f2a; margin: 0 0 8px;">You've been assigned a task</h1>
        <p style="color: #4f6b7b; margin: 0 0 20px;">Hi ${assigneeName}, ${assignerName} has assigned you a task.</p>
        <div style="background: #f1f6f9; border-radius: 10px; padding: 18px 20px; margin-bottom: 24px;">
          <div style="font-size: 16px; font-weight: 600; color: #0d1f2a; margin-bottom: 8px;">${taskTitle}</div>
          ${dueDate ? `<div style="font-size: 13px; color: #4f6b7b;">Due: <strong style="color: #0d1f2a;">${dueDate}</strong></div>` : ''}
          ${notes ? `<div style="font-size: 13px; color: #4f6b7b; margin-top: 8px;">${notes}</div>` : ''}
        </div>
        <a href="${APP_URL}/tasks" style="display: inline-block; background: #004D6F; color: #fff; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: 600; font-size: 14px;">View task →</a>
      </div>
    `,
  })
}

export async function sendEventTaskAssignedEmail(to: string, assigneeName: string, eventName: string, taskTitle: string, deadline: string | null) {
  const resend = getResend()
  if (!resend) return
  return resend.emails.send({
    from: FROM,
    to: [to],
    subject: `Event task assigned: ${taskTitle} — ${eventName}`,
    html: `
      <div style="font-family: Inter, sans-serif; max-width: 560px; margin: 0 auto; padding: 32px 24px; background: #fff;">
        <div style="margin-bottom: 24px;">
          <span style="font-size: 13px; font-weight: 600; color: #004D6F; letter-spacing: 0.08em; text-transform: uppercase;">UNIT USYD Portal</span>
        </div>
        <h1 style="font-size: 22px; font-weight: 700; color: #0d1f2a; margin: 0 0 8px;">Event task assigned</h1>
        <p style="color: #4f6b7b; margin: 0 0 20px;">Hi ${assigneeName}, you've been assigned a task for <strong style="color: #0d1f2a;">${eventName}</strong>.</p>
        <div style="background: #f1f6f9; border-radius: 10px; padding: 18px 20px; margin-bottom: 24px;">
          <div style="font-size: 16px; font-weight: 600; color: #0d1f2a; margin-bottom: 8px;">${taskTitle}</div>
          ${deadline ? `<div style="font-size: 13px; color: #4f6b7b;">Deadline: <strong style="color: #0d1f2a;">${deadline}</strong></div>` : ''}
        </div>
        <a href="${APP_URL}/events" style="display: inline-block; background: #004D6F; color: #fff; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: 600; font-size: 14px;">View event →</a>
      </div>
    `,
  })
}

export async function sendTaskDueReminderEmail(to: string, name: string, taskTitle: string, dueDate: string, isEventTask = false, eventName?: string) {
  const resend = getResend()
  if (!resend) return
  return resend.emails.send({
    from: FROM,
    to: [to],
    subject: `Reminder: "${taskTitle}" is due soon`,
    html: `
      <div style="font-family: Inter, sans-serif; max-width: 560px; margin: 0 auto; padding: 32px 24px; background: #fff;">
        <div style="margin-bottom: 24px;">
          <span style="font-size: 13px; font-weight: 600; color: #004D6F; letter-spacing: 0.08em; text-transform: uppercase;">UNIT USYD Portal</span>
        </div>
        <h1 style="font-size: 22px; font-weight: 700; color: #0d1f2a; margin: 0 0 8px;">Task due soon ⏰</h1>
        <p style="color: #4f6b7b; margin: 0 0 20px;">Hi ${name}, a task assigned to you is due on <strong style="color: #c0392b;">${dueDate}</strong>.</p>
        <div style="background: #fff5f5; border: 1px solid #fecaca; border-radius: 10px; padding: 18px 20px; margin-bottom: 24px;">
          <div style="font-size: 16px; font-weight: 600; color: #0d1f2a; margin-bottom: 4px;">${taskTitle}</div>
          ${isEventTask && eventName ? `<div style="font-size: 13px; color: #4f6b7b;">Event: ${eventName}</div>` : ''}
        </div>
        <a href="${APP_URL}/tasks" style="display: inline-block; background: #004D6F; color: #fff; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: 600; font-size: 14px;">View tasks →</a>
      </div>
    `,
  })
}

export async function sendMeetingCreatedEmail(to: string[], creatorName: string, meetingTitle: string, meetingDate: string, location: string | null) {
  const resend = getResend()
  if (!resend) return
  return resend.emails.send({
    from: FROM,
    to,
    subject: `New meeting: ${meetingTitle}`,
    html: `
      <div style="font-family: Inter, sans-serif; max-width: 560px; margin: 0 auto; padding: 32px 24px; background: #fff;">
        <div style="margin-bottom: 24px;">
          <span style="font-size: 13px; font-weight: 600; color: #004D6F; letter-spacing: 0.08em; text-transform: uppercase;">UNIT USYD Portal</span>
        </div>
        <h1 style="font-size: 22px; font-weight: 700; color: #0d1f2a; margin: 0 0 8px;">Meeting scheduled</h1>
        <p style="color: #4f6b7b; margin: 0 0 20px;">${creatorName} has scheduled a meeting.</p>
        <div style="background: #f1f6f9; border-radius: 10px; padding: 18px 20px; margin-bottom: 24px;">
          <div style="font-size: 16px; font-weight: 600; color: #0d1f2a; margin-bottom: 8px;">${meetingTitle}</div>
          <div style="font-size: 13px; color: #4f6b7b;">Date: <strong style="color: #0d1f2a;">${meetingDate}</strong></div>
          ${location ? `<div style="font-size: 13px; color: #4f6b7b; margin-top: 4px;">Location: <strong style="color: #0d1f2a;">${location}</strong></div>` : ''}
        </div>
        <a href="${APP_URL}/meetings" style="display: inline-block; background: #004D6F; color: #fff; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: 600; font-size: 14px;">View meeting →</a>
      </div>
    `,
  })
}

const safe = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export async function sendAutoSummaryEmail(to: string[], changed: { title: string; summary: string }[], waiting: { title: string; summary: string }[], problems: string[]) {
  const resend = getResend()
  if (!resend) return
  const list = (title: string, items: { title: string; summary: string }[]) => !items.length ? '' : `
    <h2 style="font-size: 16px; font-weight: 700; color: #004D6F; margin: 24px 0 8px;">${title}</h2>
    ${items.map((i) => `<div style="border-top: 1px solid #d5e0e7; padding: 10px 0; font-size: 14px; line-height: 1.5; color: #0f2a38;"><strong>${safe(i.title)}</strong><br>${safe(i.summary)}</div>`).join('')}`
  return resend.emails.send({
    from: FROM,
    to,
    subject: `Sponsor updates this week: ${changed.length} made, ${waiting.length} for you`,
    html: `
      <div style="font-family: Inter, sans-serif; max-width: 560px; margin: 0 auto; padding: 32px 24px; background: #fff;">
        <span style="font-size: 13px; font-weight: 600; color: #004D6F;">UNIT USYD Portal</span>
        <h1 style="font-size: 22px; font-weight: 700; color: #0d1f2a; margin: 16px 0 0;">Automatic sponsor updates</h1>
        ${list('Not working', problems.map((p) => ({ title: 'Problem', summary: p })))}
        ${list('Waiting for you', waiting)}
        ${list('Changed this week', changed)}
        <a href="${APP_URL}/sponsors" style="display: inline-block; margin-top: 24px; background: #004D6F; color: #fff; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: 600; font-size: 14px;">Open sponsors</a>
      </div>
    `,
  })
}
