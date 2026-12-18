const chat = document.getElementById("chat");
const input = document.getElementById("command");

function addMessage(title, content, type = "system") {
  const article = document.createElement("article");
  article.className = `message ${type}`;

  const name = document.createElement("b");
  name.textContent = title;

  const paragraph = document.createElement("p");
  paragraph.textContent = content;

  const time = document.createElement("time");
  time.textContent = new Date().toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit"
  });

  article.append(name, paragraph, time);
  chat.appendChild(article);
  chat.scrollTop = chat.scrollHeight;
}

function gameAction(action) {
  addMessage("Хусрав", action, "player");

  const responses = {
    "Осмотреть рынок": "Ты осматриваешь торговые ряды. Видны кузница, лавка травника и несколько торговцев.",
    "Персонаж": "Досье персонажа. Хусрав — ранг 1, начальная ступень. Подробные характеристики подключим из игровой базы.",
    "Культивация": "Раздел культивации. Здесь будут ранг, ступень, эссенция и методы культивации.",
    "Коллекция Gu": "Коллекция Gu пока находится в разработке.",
    "Инвентарь": "Инвентарь пока находится в разработке.",
    "Карта мира": "Карта мира пока находится в разработке.",
    "Журнал": "В журнале будут задания, события, путешествия и история персонажа."
  };

  addMessage("Система", responses[action] || "Это действие пока не подключено.");
}

function sendCommand(event) {
  event.preventDefault();

  const command = input.value.trim();
  if (!command) return;

  input.value = "";
  gameAction(command);
}
