document.getElementById("summarizeBtn").addEventListener("click", async () => {
  const transcript = document.getElementById("transcript").value;
  const prompt = document.getElementById("prompt").value;
  const output = document.getElementById("output");

  output.textContent = "⏳ Summarizing...";

  try {
    const res = await fetch("/summarize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transcript, prompt }),
    });

    const data = await res.json();
    if (data.error) {
      output.textContent = "❌ Error: " + data.error;
    } else {
      output.textContent = data.summary;
    }
  } catch (err) {
    output.textContent = "❌ Request failed: " + err.message;
  }
});
