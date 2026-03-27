import { initializeApp } from "https://www.gstatic.com/firebasejs/12.4.0/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut, deleteUser } from "https://www.gstatic.com/firebasejs/12.4.0/firebase-auth.js";
import {
    getFirestore,
    doc,
    getDoc,
    updateDoc,
    deleteDoc,
    collection,
    query,
    where,
    orderBy,
    onSnapshot
} from "https://www.gstatic.com/firebasejs/12.4.0/firebase-firestore.js";

// --- 2. CREDENCIALES DE FIREBASE ---
const firebaseConfig = {
    apiKey: "AIzaSyC7zx9CreT58V1AWTq7pMoS_ps65mXf-9Y",
    authDomain: "mis-manos-hablaran-44e17.firebaseapp.com",
    projectId: "mis-manos-hablaran-44e17",
    storageBucket: "mis-manos-hablaran-44e17.firebasestorage.app",
    messagingSenderId: "637462888639",
    appId: "1:637462888639:web:c4070137237c211dbd460a",
    measurementId: "G-5E2QC1Z09F"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);


function escucharMuro() {
    const muroContenedor = document.getElementById('muro-contenido');
    if (!muroContenedor) return;

    const q = query(
        collection(db, "solicitudes_multimedia"),
        where("estado", "==", "aceptado"),
        orderBy("fecha", "desc")
    );

    onSnapshot(q, (snapshot) => {
                muroContenedor.innerHTML = '';
                snapshot.forEach(docSnap => {
                            const data = docSnap.data();
                            const post = document.createElement('div');
                            post.className = "bg-white rounded-xl shadow-md overflow-hidden border border-gray-200 mb-4";
                            post.innerHTML = `
                <div class="p-4 flex items-center border-b border-gray-100">
                    <div class="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 font-bold">
                        ${data.profesorNombre ? data.profesorNombre.charAt(0) : 'P'}
                    </div>
                    <div class="ml-3">
                        <p class="text-sm font-bold text-gray-900">${data.profesorNombre || 'Profesor'}</p>
                        <p class="text-xs text-gray-500">Publicado recientemente</p>
                    </div>
                </div>
                <div class="p-0">
                    ${data.tipo.includes('video') 
                        ? `<video src="${data.archivoURL}" controls class="w-full"></video>` 
                        : `<img src="${data.archivoURL}" class="w-full object-cover">`}
                </div>
                <div class="p-4">
                    <p class="text-gray-700 font-medium">${data.nombreArchivo}</p>
                </div>
            `;
            muroContenedor.appendChild(post);
        });
    });
}

// Inicializar escucha si el elemento existe
escucharMuro();

// --- VARIABLES GLOBALES Y CONSTANTES ---
const AVAILABLE_PROFILE_IMAGES = [
    'usuarios/usuario_1.png', 'usuarios/usuario_2.png', 'usuarios/usuario_3.png',
    'usuarios/usuario_4.png', 'usuarios/usuario_5.png', 'usuarios/usuario_6.png',
    'usuarios/usuario_7.png', 'usuarios/usuario_8.png', 'usuarios/usuario_9.png',
    'usuarios/usuario_10.jpg', 'usuarios/usuario_11.jpg', 'usuarios/usuario_12.jpg',
    'usuarios/usuario_13.jpg',
];

let areAllLevelsComplete = false;
let currentUserId = null;

const TOTAL_LETTERS = 26;
const TOTAL_WORDS_LEVEL_2 = 22;
const TOTAL_DAYS = 10;
const TOTAL_MONTHS = 16;

// --- ELEMENTOS DEL DOM ---
const userIdDisplay = document.getElementById('profile-username');
const profileImage = document.getElementById('profile-picture');
const loadingMessage = document.getElementById('loading-message');

const profileModal = document.getElementById('profile-modal');
const infoModal = document.getElementById('info-modal');
const selectProfileImageModal = document.getElementById('select-profile-image-modal');

const showProfileButton = document.getElementById('show-profile-button');
const showProfileButtonMobile = document.getElementById('show-profile-button-mobile');
const showInfoButton = document.getElementById('show-info-button');
const showInfoButtonMobile = document.getElementById('show-info-button-mobile');
const changeProfilePictureButton = document.getElementById('change-profile-picture-button');
const profileImageOptions = document.getElementById('profile-image-options');

const progressLettersBar = document.getElementById('progress-letters-bar');
const progressLettersPercentage = document.getElementById('progress-letters-percentage');
const progressWordsBar = document.getElementById('progress-words-bar');
const progressWordsPercentage = document.getElementById('progress-words-percentage');
const progressDaysBar = document.getElementById('progress-days-bar');
const progressDaysPercentageText = document.getElementById('progress-days-percentage-text');
const progressMonthsBar = document.getElementById('progress-months-bar');
const progressMonthsPercentageText = document.getElementById('progress-months-percentage-text');

// --- AUTH STATE ---
onAuthStateChanged(auth, (user) => {
    if (user) {
        currentUserId = user.uid;
        loadUserData(currentUserId);
    } else {
        window.location.href = 'index.html';
    }
});

// --- CARGA DE DATOS Y DESBLOQUEO ---
async function loadUserData(userId) {
    if (loadingMessage) loadingMessage.textContent = 'Actualizando progreso...';
    try {
        const profileSnap = await getDoc(doc(db, "perfiles", userId));
        if (profileSnap.exists()) {
            const data = profileSnap.data();
            if (userIdDisplay) userIdDisplay.textContent = data.username || 'Usuario';
            if (profileImage) profileImage.src = data.photoURL || 'https://placehold.co/120x120?text=👤';

            // Desbloqueo visual
            if (data.nivel1_completado) unlockLevelUI('level-2');
            if (data.nivel2_completado) unlockLevelUI('level-3');
            if (data.nivel3_completado) unlockLevelUI('level-4');

            areAllLevelsComplete = data.nivel1_completado && data.nivel2_completado &&
                data.nivel3_completado && data.nivel4_completado;

            const l = data.nivel1_completado ? TOTAL_LETTERS : 0;
            const w = data.nivel2_completado ? TOTAL_WORDS_LEVEL_2 : 0;
            const d = data.nivel3_completado ? TOTAL_DAYS : 0;
            const m = data.nivel4_completado ? TOTAL_MONTHS : 0;

            displayProgressLevels(l, w, d, m);
        }
    } catch (e) { console.error("Error al cargar datos:", e); } finally { if (loadingMessage) loadingMessage.classList.add('hidden'); }
}

function unlockLevelUI(levelId) {
    const card = document.getElementById(levelId);
    if (!card) return;

    card.classList.remove('opacity-60', 'pointer-events-none', 'border-gray-400');
    card.classList.add('border-blue-500', 'cursor-pointer');

    const lockIcon = card.querySelector('.ph-lock-fill, .ph-lock-key');
    if (lockIcon) {
        lockIcon.className = 'ph-check-circle-fill text-2xl ml-2 text-green-500';
    } else {
        const title = card.querySelector('h3');
        if (title) {
            title.innerHTML = title.innerHTML.replace(/<i.*ph-lock-fill.*<\/i>/, '<span class="text-green-500 ml-2">✅</span>');
        }
    }

    const btn = card.querySelector('button');
    if (btn) {
        btn.textContent = 'Comenzar';
        btn.classList.replace('bg-gray-400', 'bg-blue-500');
    }
}

function displayProgressLevels(l, w, d, m) {
    const update = (bar, text, countId, current, total) => {
        const percent = Math.round((current / total) * 100);
        if (bar) bar.style.width = percent + "%";
        if (text) text.textContent = percent + "%";
        const countEl = document.getElementById(countId);
        if (countEl) countEl.textContent = "[" + current + "/" + total + " completado]";
    };

    update(progressLettersBar, progressLettersPercentage, 'progress-letters-count', l, TOTAL_LETTERS);
    update(progressWordsBar, progressWordsPercentage, 'progress-words-count', w, TOTAL_WORDS_LEVEL_2);
    update(progressDaysBar, progressDaysPercentageText, 'progress-days-count', d, TOTAL_DAYS);
    update(progressMonthsBar, progressMonthsPercentageText, 'progress-months-count', m, TOTAL_MONTHS);
}

// --- EDICIÓN DE NOMBRE ---
const editBtn = document.getElementById("edit-username-btn");
const usernameInput = document.getElementById("username-input");

if (editBtn && usernameInput) {
    editBtn.addEventListener("click", function() {
        usernameInput.classList.remove("hidden");
        userIdDisplay.classList.add("hidden");
        usernameInput.value = userIdDisplay.textContent;
        usernameInput.focus();
    });

    const saveName = async function() {
        const newName = usernameInput.value.trim();
        if (newName && currentUserId) {
            try {
                await updateDoc(doc(db, "perfiles", currentUserId), { username: newName });
                userIdDisplay.textContent = newName;
            } catch (e) { console.error("Error al guardar nombre:", e); }
        }
        usernameInput.classList.add("hidden");
        userIdDisplay.classList.remove("hidden");
    };

    usernameInput.addEventListener("keydown", function(e) { if (e.key === "Enter") saveName(); });
    usernameInput.addEventListener("blur", saveName);
}

// --- FOTOS DE PERFIL ---
if (profileImageOptions) {
    profileImageOptions.innerHTML = '';
    AVAILABLE_PROFILE_IMAGES.forEach(function(path) {
        const img = document.createElement('img');
        img.src = path;
        img.className = "w-20 h-20 rounded-full cursor-pointer hover:scale-110 transition border-2 border-transparent hover:border-blue-500";
        img.onclick = async function() {
            if (currentUserId) {
                try {
                    await updateDoc(doc(db, "perfiles", currentUserId), { photoURL: path });
                    profileImage.src = path;
                    selectProfileImageModal.classList.add('hidden');
                } catch (e) { console.error("Error al actualizar foto:", e); }
            }
        };
        profileImageOptions.appendChild(img);
    });
}

// --- ELIMINAR CUENTA ---
const deleteAccountBtn = document.getElementById('delete-account-btn');
if (deleteAccountBtn) {
    deleteAccountBtn.addEventListener('click', async function() {
        const confirmDelete = confirm("⚠️ ¿Estás seguro? Esta acción eliminará permanentemente tu progreso y cuenta.");
        if (confirmDelete && currentUserId) {
            try {
                await deleteDoc(doc(db, "perfiles", currentUserId));
                const user = auth.currentUser;
                await deleteUser(user);
                alert("Cuenta eliminada correctamente.");
                window.location.href = 'index.html';
            } catch (e) {
                console.error("Error al eliminar cuenta:", e);
                alert("Por seguridad, debes haber iniciado sesión recientemente para eliminar tu cuenta.");
            }
        }
    });
}

// --- NAVEGACIÓN Y MODALES ---
function toggleModal(modal, show) {
    if (modal) {
        if (show) modal.classList.remove('hidden');
        else modal.classList.add('hidden');
    }
}

if (showProfileButton) showProfileButton.addEventListener('click', function() { toggleModal(profileModal, true); });
if (showProfileButtonMobile) showProfileButtonMobile.addEventListener('click', function() { toggleModal(profileModal, true); });
if (showInfoButton) showInfoButton.addEventListener('click', function() { toggleModal(infoModal, true); });
if (showInfoButtonMobile) showInfoButtonMobile.addEventListener('click', function() { toggleModal(infoModal, true); });
if (changeProfilePictureButton) changeProfilePictureButton.addEventListener('click', function() { toggleModal(selectProfileImageModal, true); });

const closeProfile = document.getElementById('close-profile-modal');
if (closeProfile) closeProfile.addEventListener('click', function() { toggleModal(profileModal, false); });

const closeInfo = document.getElementById('close-info-modal');
if (closeInfo) closeInfo.addEventListener('click', function() { toggleModal(infoModal, false); });

const closeSelect = document.getElementById('close-select-image-modal');
if (closeSelect) closeSelect.addEventListener('click', function() { toggleModal(selectProfileImageModal, false); });

// Navegación niveles
document.querySelectorAll('.level-card').forEach(function(card) {
    card.addEventListener('click', function() {
        if (!card.classList.contains('pointer-events-none')) {
            const routes = { 'level-1': 'niveles_1.html', 'level-2': 'niveles_2.html', 'level-3': 'niveles_3.html', 'level-4': 'niveles_4.html' };
            window.location.href = routes[card.id];
        }
    });
});

// Diccionario
const handleDic = function() {
    if (areAllLevelsComplete) window.location.href = 'diccionario.html';
    else alert("🔒 Debes completar los 4 niveles para acceder al diccionario.");
};
const dictBtn = document.getElementById('show-dictionary-button');
if (dictBtn) dictBtn.addEventListener('click', handleDic);

const dictBtnMobile = document.getElementById('show-dictionary-button-mobile');
if (dictBtnMobile) dictBtnMobile.addEventListener('click', handleDic);

const muroBtn = document.getElementById('btn-muro');
if (muroBtn) muroBtn.addEventListener('click', function() { window.location.href = 'muro_comunidad.html'; });
 
// Logout
const doLogout = function() { signOut(auth).then(function() { window.location.href = 'index.html'; }); };
const logoutSide = document.getElementById('logout-button-sidebar');
if (logoutSide) logoutSide.addEventListener('click', doLogout);

const logoutMob = document.getElementById('logout-button-mobile');
if (logoutMob) logoutMob.addEventListener('click', doLogout);

const q = query(
    collection(db, "solicitudes_multimedia"),
    where("estado", "==", "aceptado"),
    orderBy("fecha", "desc")
);

onSnapshot(q, (snapshot) => {
           const muro = document.getElementById('muro-contenido');
    if (!muro) return; // ← esta línea faltaba
    muro.innerHTML = '';
    // ... resto igual
            snapshot.forEach(docSnap => {
                        const data = docSnap.data();
                        const post = document.createElement('div');
                        post.className = "bg-white rounded-xl shadow-md overflow-hidden border border-gray-200";
                        post.innerHTML = `
                <div class="p-4 flex items-center border-b border-gray-100">
                    <div class="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 font-bold">
                        ${data.profesorNombre.charAt(0)}
                    </div>
                    <div class="ml-3">
                        <p class="text-sm font-bold text-gray-900">${data.profesorNombre}</p>
                        <p class="text-xs text-gray-500">Publicado recientemente</p>
                    </div>
                </div>
                <div class="p-0">
                    ${data.tipo.includes('video') 
                        ? `<video src="${data.archivoURL}" controls class="w-full"></video>` 
                        : `<img src="${data.archivoURL}" class="w-full object-cover">`}
                </div>
                <div class="p-4">
                    <p class="text-gray-700 font-medium">${data.nombreArchivo}</p>
                </div>
            `;
            muro.appendChild(post);
        });
    });
    // Dentro de tu lógica de navegación entrara a muro comunidad