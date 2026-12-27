if (!process.env.PANNA_JOB_SECRET) throw new Error("PANNA_JOB_SECRET is required.");
const response = await fetch("http://127.0.0.1:3000/api/reminders/deliver?dryRun=1", {
  method: "POST",
  headers: { Authorization: `Bearer ${process.env.PANNA_JOB_SECRET}` },
});
if (!response.ok) throw new Error(`Reminder check failed (${response.status}).`);
const result = await response.json();
if (!result.dryRun || typeof result.eligible !== "number") throw new Error("Reminder check returned an invalid response.");
console.log("Reminder configuration and eligibility check passed. No email was sent.");
