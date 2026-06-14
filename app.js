const STORAGE_KEY = "lisc-plants-v1";
const DEFAULT_IMAGE = "assets/default-monstera.png";
const NOTIFICATION_KEY = "lisc-notifications-enabled";
const NOTIFIED_DATE_KEY = "lisc-last-notification-date";

const elements = {
  plantList: document.querySelector("#plantList"),
  template: document.querySelector("#plantCardTemplate"),
  plantDialog: document.querySelector("#plantDialog"),
  detailsDialog: document.querySelector("#detailsDialog"),
  detailsContent: document.querySelector("#detailsContent"),
  plantForm: document.querySelector("#plantForm"),
  photoInput: document.querySelector("#photoInput"),
  photoPreview: document.querySelector("#photoPreview"),
  identifyButton: document.querySelector("#identifyButton"),
  recognitionStatus: document.querySelector("#recognitionStatus"),
  name: document.querySelector("#plantName"),
  species: document.querySelector("#species"),
  interval: document.querySelector("#wateringInterval"),
  notes: document.querySelector("#careNotes"),
  dueCount: document.querySelector("#dueCount"),
  plantCount: document.querySelector("#plantCount"),
  filterButton: document.querySelector("#filterButton"),
  installButton: document.querySelector("#installButton"),
  notificationButton: document.querySelector("#notificationButton")
};

let plants = loadPlants();
let photoData = "";
let dueOnly = false;
let installPrompt = null;

function loadPlants() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (Array.isArray(saved)) return saved;
  } catch {}

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 8);
  return [{
    id: crypto.randomUUID(),
    name: "Monstera w salonie",
    species: "Monstera deliciosa",
    interval: 7,
    notes: "Lubi jasne, rozproszone światło. Podlej dopiero, gdy wierzchnia warstwa ziemi przeschnie. Liście warto przecierać wilgotną ściereczką.",
    photo: DEFAULT_IMAGE,
    waterings: [yesterday.toISOString()]
  }];
}

function savePlants() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(plants));
}

function startOfDay(value = new Date()) {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date;
}

function nextWatering(plant) {
  const last = plant.waterings?.length ? new Date(plant.waterings[0]) : new Date();
  const next = startOfDay(last);
  next.setDate(next.getDate() + Number(plant.interval));
  return next;
}

function daysUntil(date) {
  return Math.ceil((startOfDay(date) - startOfDay()) / 86400000);
}

function dateLabel(date) {
  return new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "long" }).format(new Date(date));
}

function statusFor(plant) {
  const days = daysUntil(nextWatering(plant));
  if (days < 0) return { due: true, badge: `${Math.abs(days)} dni po terminie`, line: "Wymaga podlania" };
  if (days === 0) return { due: true, badge: "Podlej dzisiaj", line: "Termin przypada dzisiaj" };
  if (days === 1) return { due: false, badge: "Jutro", line: "Kolejne podlewanie jutro" };
  return { due: false, badge: `Za ${days} dni`, line: `Kolejne podlewanie ${dateLabel(nextWatering(plant))}` };
}

function render() {
  const visible = dueOnly ? plants.filter(plant => statusFor(plant).due) : plants;
  elements.plantList.replaceChildren();

  if (!visible.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.innerHTML = dueOnly
      ? "<strong>Wszystko podlane</strong>Dzisiaj żadna roślina nie czeka na wodę."
      : "<strong>Tu zamieszkają Twoje rośliny</strong>Dodaj pierwszą roślinę i jej rytm podlewania.";
    elements.plantList.append(empty);
  }

  visible.forEach(plant => {
    const status = statusFor(plant);
    const card = elements.template.content.cloneNode(true);
    const image = card.querySelector(".plant-photo");
    image.src = plant.photo || DEFAULT_IMAGE;
    image.alt = `Zdjęcie rośliny ${plant.name}`;
    card.querySelector(".plant-name").textContent = plant.name;
    card.querySelector(".plant-species").textContent = plant.species || "Gatunek nieustalony";
    card.querySelector(".watering-date").textContent = status.line;
    const pill = card.querySelector(".status-pill");
    pill.textContent = status.badge;
    pill.classList.toggle("due", status.due);
    card.querySelector(".plant-main").addEventListener("click", () => showDetails(plant.id));
    card.querySelector(".water-button").addEventListener("click", () => waterPlant(plant.id));
    elements.plantList.append(card);
  });

  elements.plantCount.textContent = plants.length;
  elements.dueCount.textContent = plants.filter(plant => statusFor(plant).due).length;
}

function waterPlant(id) {
  const plant = plants.find(item => item.id === id);
  if (!plant) return;
  const today = new Date().toISOString();
  const alreadyToday = plant.waterings?.some(date => startOfDay(date).getTime() === startOfDay(today).getTime());
  if (!alreadyToday) plant.waterings = [today, ...(plant.waterings || [])];
  savePlants();
  render();
}

function showDetails(id) {
  const plant = plants.find(item => item.id === id);
  if (!plant) return;
  const history = (plant.waterings || []).slice(0, 8)
    .map(date => `<li>${new Intl.DateTimeFormat("pl-PL", { dateStyle: "long" }).format(new Date(date))}</li>`)
    .join("");
  elements.detailsContent.innerHTML = `
    <img class="details-image" src="${plant.photo || DEFAULT_IMAGE}" alt="Zdjęcie rośliny ${escapeHtml(plant.name)}">
    <div class="details-photo-actions">
      <button class="change-photo-button" data-action="change-photo" type="button">Zmień zdjęcie</button>
      <input class="change-photo-input" type="file" accept="image/*" capture="environment" hidden>
      <span class="change-photo-status" role="status"></span>
    </div>
    <div class="details-body">
      <h2>${escapeHtml(plant.name)}</h2>
      <span class="plant-species">${escapeHtml(plant.species || "Gatunek nieustalony")}</span>
      <h3>Pielęgnacja</h3>
      <p>${escapeHtml(plant.notes || "Brak własnych notatek o pielęgnacji.")}</p>
      <h3>Historia podlewania</h3>
      ${history ? `<ol class="history">${history}</ol>` : "<p>Jeszcze bez wpisów.</p>"}
      <div class="dialog-actions">
        <button class="secondary-button" data-action="close" type="button">Zamknij</button>
        <button class="undo-button" data-action="undo" type="button" ${plant.waterings?.length ? "" : "disabled"}>Cofnij podlewanie</button>
      </div>
      <button class="delete-link" data-action="delete" type="button">Usuń roślinę</button>
    </div>`;
  elements.detailsContent.querySelector('[data-action="close"]').addEventListener("click", () => elements.detailsDialog.close());
  const changePhotoInput = elements.detailsContent.querySelector(".change-photo-input");
  const changePhotoButton = elements.detailsContent.querySelector('[data-action="change-photo"]');
  const changePhotoStatus = elements.detailsContent.querySelector(".change-photo-status");
  changePhotoButton.addEventListener("click", () => changePhotoInput.click());
  changePhotoInput.addEventListener("change", async event => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      changePhotoStatus.textContent = "Zdjęcie jest za duże. Wybierz plik do 20 MB.";
      return;
    }
    changePhotoButton.disabled = true;
    changePhotoStatus.textContent = "Przygotowuję zdjęcie...";
    try {
      plant.photo = await resizePhoto(file);
      savePlants();
      render();
      elements.detailsContent.querySelector(".details-image").src = plant.photo;
      changePhotoStatus.textContent = "Zdjęcie zostało zmienione.";
    } catch {
      changePhotoStatus.textContent = "Nie udało się odczytać zdjęcia.";
    } finally {
      changePhotoButton.disabled = false;
    }
  });
  elements.detailsContent.querySelector('[data-action="undo"]').addEventListener("click", () => {
    undoWatering(plant.id);
    elements.detailsDialog.close();
  });
  elements.detailsContent.querySelector('[data-action="delete"]').addEventListener("click", () => {
    if (!confirm(`Usunąć roślinę „${plant.name}”?`)) return;
    plants = plants.filter(item => item.id !== id);
    savePlants();
    elements.detailsDialog.close();
    render();
  });
  elements.detailsDialog.showModal();
}

function undoWatering(id) {
  const plant = plants.find(item => item.id === id);
  if (!plant?.waterings?.length) return;
  plant.waterings = plant.waterings.slice(1);
  savePlants();
  render();
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[char]);
}

function resetForm() {
  elements.plantForm.reset();
  elements.interval.value = 7;
  elements.photoPreview.hidden = true;
  elements.photoPreview.removeAttribute("src");
  elements.identifyButton.disabled = true;
  elements.recognitionStatus.textContent = "";
  photoData = "";
}

document.querySelector("#addPlantButton").addEventListener("click", () => {
  resetForm();
  elements.plantDialog.showModal();
});
document.querySelector("#closeDialogButton").addEventListener("click", () => elements.plantDialog.close());

elements.photoInput.addEventListener("change", async event => {
  const file = event.target.files?.[0];
  if (!file) return;
  if (file.size > 20 * 1024 * 1024) {
    elements.recognitionStatus.textContent = "Zdjęcie jest za duże. Wybierz plik do 20 MB.";
    return;
  }
  elements.recognitionStatus.textContent = "Przygotowuję zdjęcie...";
  try {
    photoData = await resizePhoto(file);
    elements.photoPreview.src = photoData;
    elements.photoPreview.hidden = false;
    elements.identifyButton.disabled = false;
    elements.recognitionStatus.textContent = "Zdjęcie gotowe.";
  } catch {
    elements.recognitionStatus.textContent = "Nie udało się odczytać zdjęcia. Spróbuj ponownie.";
  }
});

function resizePhoto(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const image = new Image();
      image.onerror = reject;
      image.onload = () => {
        const maxEdge = 1200;
        const scale = Math.min(1, maxEdge / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.76));
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

elements.identifyButton.addEventListener("click", () => {
  elements.recognitionStatus.textContent = "Rozpoznawanie AI zostanie uruchomione po podłączeniu usługi chmurowej. Możesz już wpisać nazwę ręcznie i zapisać zdjęcie.";
});

elements.plantForm.addEventListener("submit", event => {
  event.preventDefault();
  plants.unshift({
    id: crypto.randomUUID(),
    name: elements.name.value.trim(),
    species: elements.species.value.trim(),
    interval: Number(elements.interval.value),
    notes: elements.notes.value.trim(),
    photo: photoData || DEFAULT_IMAGE,
    waterings: []
  });
  savePlants();
  elements.plantDialog.close();
  render();
});

elements.filterButton.addEventListener("click", () => {
  dueOnly = !dueOnly;
  elements.filterButton.textContent = dueOnly ? "Pokaż wszystkie" : "Wszystkie";
  elements.filterButton.setAttribute("aria-pressed", String(dueOnly));
  render();
});

window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  installPrompt = event;
  elements.installButton.hidden = false;
});

elements.installButton.addEventListener("click", async () => {
  if (!installPrompt) return;
  await installPrompt.prompt();
  installPrompt = null;
  elements.installButton.hidden = true;
});

function notificationsEnabled() {
  return "Notification" in window
    && localStorage.getItem(NOTIFICATION_KEY) === "true"
    && Notification.permission === "granted";
}

function updateNotificationButton() {
  const supported = "Notification" in window && "serviceWorker" in navigator;
  elements.notificationButton.disabled = !supported;
  const enabled = supported && notificationsEnabled();
  elements.notificationButton.classList.toggle("notification-active", enabled);
  elements.notificationButton.setAttribute("aria-pressed", String(enabled));
  elements.notificationButton.title = supported
    ? (enabled ? "Wyłącz powiadomienia" : "Włącz powiadomienia")
    : "Powiadomienia nie są obsługiwane";
}

async function showAppNotification(title, body, tag) {
  const registration = await navigator.serviceWorker.ready;
  await registration.showNotification(title, {
    body,
    tag,
    icon: "assets/app-icon-192.png",
    badge: "assets/app-icon-192.png",
    data: { url: "./" }
  });
}

async function notifyDuePlants() {
  if (!notificationsEnabled()) return;
  const today = startOfDay().toISOString();
  if (localStorage.getItem(NOTIFIED_DATE_KEY) === today) return;
  const due = plants.filter(plant => statusFor(plant).due);
  if (!due.length) return;
  const body = due.length === 1
    ? `${due[0].name} czeka na podlewanie.`
    : `${due.length} roślin czeka dziś na podlewanie.`;
  await showAppNotification("Czas zadbać o rośliny", body, "watering-reminder");
  localStorage.setItem(NOTIFIED_DATE_KEY, today);
}

elements.notificationButton.addEventListener("click", async () => {
  if (!("Notification" in window) || !("serviceWorker" in navigator)) return;
  if (notificationsEnabled()) {
    localStorage.setItem(NOTIFICATION_KEY, "false");
    updateNotificationButton();
    return;
  }
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    updateNotificationButton();
    return;
  }
  localStorage.setItem(NOTIFICATION_KEY, "true");
  updateNotificationButton();
  await showAppNotification("Powiadomienia włączone", "Przypomnę Ci o roślinach wymagających podlania.", "notifications-enabled");
});

document.querySelector("#todayLabel").textContent = new Intl.DateTimeFormat("pl-PL", {
  weekday: "long", day: "numeric", month: "long"
}).format(new Date());

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("service-worker.js").then(() => notifyDuePlants()).catch(() => {});
}
updateNotificationButton();
render();
