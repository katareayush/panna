if (!process.env.PANNA_JOB_SECRET) throw new Error("PANNA_JOB_SECRET is required.");
const response = await fetch("http://127.0.0.1:3000/api/reminders/deliver", {
  method: "POST",
  headers: { Authorization: `Bearer ${process.env.PANNA_JOB_SECRET}` },
});
if (!response.ok) throw new Error(`Reminder delivery failed (${response.status}).`);
const result = await response.json();
console.log(`Reading reminders: ${result.sent} sent, ${result.failed} failed.`);
if (result.failed) process.exitCode = 1;
