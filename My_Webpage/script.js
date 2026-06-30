async function sendMessage() {
    let input = document.getElementById('userInput').value;
    let chat = document.getElementById('aiChat');

    // Display user message
    let userMsg = document.createElement('div');
    userMsg.textContent = "You: " + input;
    chat.appendChild(userMsg);

    // Send message to server and get AI response
    try {
        const response = await fetch("http://localhost:3000/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ message: input })
        });

        const data = await response.json();

        // Display AI response
        let aiMsg = document.createElement('div');
        aiMsg.textContent = "AI: " + data.reply;
        chat.appendChild(aiMsg);
    } catch (error) {
        console.error(error);
    }

    document.getElementById('userInput').value = "";
    chat.scrollTop = chat.scrollHeight;
}
