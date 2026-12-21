const feed = document.getElementById("feed");
const uploadBtn = document.getElementById("uploadBtn");
const videoInput = document.getElementById("videoInput");

feed.innerHTML = "";

const videos = [
    {
        src: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
        author: "@nox_nature",
        caption: "Beautiful nature 🌸",
        category: "nature"
    },
    {
        src: "https://media.w3.org/2010/05/bunny/trailer.mp4",
        author: "@nox_movies",
        caption: "Big Buck Bunny 🐰",
        category: "animals"
    },
    {
        src: "https://media.w3.org/2010/05/sintel/trailer.mp4",
        author: "@nox_cinema",
        caption: "Sintel 🎬",
        category: "gaming"
    }
];

const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
        const video = entry.target.querySelector("video");
        if (!video) return;

        if (entry.isIntersecting) {
            document.querySelectorAll("#feed video").forEach(v => { v.muted = true; });
            video.play().catch(() => {});
        } else {
            video.pause();
        }
    });
}, { threshold: 0.65 });

let activeCategory = "all";

function addVideo(src, author, caption, category = "all") {
    const card = document.createElement("div");
    card.className = "video";
    card.dataset.src = src;
    card.dataset.author = author;
    card.dataset.caption = caption;
    card.dataset.category = category;
    card.style.display = activeCategory === "all" || activeCategory === category ? "" : "none";

    card.innerHTML = `
        <video muted loop playsinline preload="metadata"></video>
        <div class="video-info">
            <h2>${author}</h2>
            <p>${caption}</p>
        </div>
        <div class="actions">
            <button class="like">♡ <small>0</small></button>
            <button class="comment">💬</button>
            <button class="save">🔖</button>
            <button class="share">↗</button>
            <button class="sound">🔇</button>
        </div>
    `;

    const video = card.querySelector("video");
    video.src = src;

    video.addEventListener("click", async () => {
        try {
            if (document.fullscreenElement) {
                await document.exitFullscreen();
            } else if (video.requestFullscreen) {
                await video.requestFullscreen();
            } else if (video.webkitEnterFullscreen) {
                video.webkitEnterFullscreen();
            }
        } catch (error) {
            console.log("Fullscreen:", error);
        }
    });

    let liked = isNoxLiked(card);
    const soundBtn = card.querySelector(".sound");

    const saveBtn = card.querySelector(".save");
    saveBtn.onclick = () => toggleNoxSaved(card, saveBtn);


    soundBtn.onclick = () => {
        video.muted = !video.muted;
        soundBtn.textContent = video.muted ? "🔇" : "🔊";
    };

    function setVideoLike() {
        liked = true;
        const likeBtn = card.querySelector(".like");
        likeBtn.innerHTML = "♥ <small>1</small>";
        likeBtn.style.color = "#ff315b";
        updateNoxLike(card, true);
    }

    card.querySelector(".like").onclick = function() {
        liked = !liked;
        this.innerHTML = liked ? "♥ <small>1</small>" : "♡ <small>0</small>";
        this.style.color = liked ? "#ff315b" : "white";
        updateNoxLike(card, liked);
    };

    let lastTap = 0;
    video.addEventListener("touchend", (event) => {
        const now = Date.now();
        if (now - lastTap < 350) {
            event.preventDefault();
            setVideoLike();
        }
        lastTap = now;
    });

    video.addEventListener("dblclick", setVideoLike);

    card.querySelector(".comment").onclick = () => openComments(card);

    card.querySelector(".share").onclick = () => {
        document.getElementById("noxShareMenu")?.remove();

        const menu = document.createElement("div");
        menu.id = "noxShareMenu";
        menu.innerHTML = `
            <div class="nox-share-box">
                <h2>NØX SHARE</h2>
                <button id="noxCopyLink">🔗 Сілтемені көшіру</button>
                <button id="noxNativeShare">📤 Бөлісу</button>
                <button id="noxShareRepost">🔁 Repost</button>
                <button id="noxCloseShare">✕ Жабу</button>
            </div>
        `;
        document.body.appendChild(menu);

        menu.querySelector("#noxCloseShare").onclick = () => menu.remove();

        menu.querySelector("#noxCopyLink").onclick = async () => {
            try {
                await navigator.clipboard.writeText(location.href);
                alert("Сілтеме көшірілді!");
            } catch {
                prompt("Сілтемені көшір:", location.href);
            }
        };

        menu.querySelector("#noxNativeShare").onclick = async () => {
            try {
                if (navigator.share) {
                    await navigator.share({
                        title: "NØX SHORTS",
                        text: author + " — " + caption,
                        url: location.href
                    });
                } else {
                    await navigator.clipboard.writeText(location.href);
                    alert("Сілтеме көшірілді!");
                }
            } catch (error) {
                console.log("Share:", error.message);
            }
        };

        menu.querySelector("#noxShareRepost").onclick = () => {
            toggleNoxRepost(card, menu.querySelector("#noxShareRepost"));
            menu.remove();
        };
    };

    feed.appendChild(card);
    restoreNoxSaved(card);
    restoreNoxRepost(card);
    observer.observe(card);
}

videos.forEach(v => addVideo(v.src, v.author, v.caption, v.category));

uploadBtn.onclick = () => videoInput.click();

videoInput.onchange = () => {
    const file = videoInput.files[0];

    if (!file || !file.type.startsWith("video/")) return;

    const url = URL.createObjectURL(file);
    addVideo(url, "@nox_creator", file.name);

    feed.lastElementChild.scrollIntoView({ behavior: "smooth" });
    videoInput.value = "";
};

console.log("NØX SHORTS AUTO FEED READY");


// NØX PIXABAY VIDEO FEED
let nextPage = 1;
let loadingVideos = false;
let hasMoreVideos = true;
let loadedPixabayIds = new Set();

async function loadPixabayVideos(category = activeCategory, reset = false) {
    if (loadingVideos || (!hasMoreVideos && !reset)) return;

    loadingVideos = true;

    if (reset) {
        nextPage = 1;
        hasMoreVideos = true;
        loadedPixabayIds.clear();
        feed.innerHTML = "";
    }

    try {
        const response = await fetch(
            `http://127.0.0.1:3000/api/videos?category=${encodeURIComponent(category)}&page=${nextPage}`
        );

        if (!response.ok) throw new Error("API error: " + response.status);

        const data = await response.json();

        const freshVideos = (data.videos || []).filter(v => {
            if (loadedPixabayIds.has(v.id)) return false;
            loadedPixabayIds.add(v.id);
            return true;
        });

        freshVideos.forEach(v => {
            addVideo(v.src, v.author, v.caption, v.category);
        });

        hasMoreVideos = freshVideos.length > 0;
        nextPage++;

        console.log("NØX PIXABAY:", freshVideos.length, "videos loaded");

    } catch (error) {
        console.error("NØX PIXABAY ERROR:", error.message);

        if (reset && feed.children.length === 0) {
            videos.forEach(v => {
                addVideo(v.src, v.author, v.caption, v.category);
            });
        }
    } finally {
        loadingVideos = false;
    }
}

feed.addEventListener("scroll", () => {
    const nearBottom =
        feed.scrollTop + feed.clientHeight >= feed.scrollHeight - 500;

    if (nearBottom) {
        loadPixabayVideos();
    }
});

loadPixabayVideos("all", true);

console.log("NØX PIXABAY FEED READY");
// NØX COMMENTS SYSTEM — PERSISTENT
function openComments(card) {
    let panel = document.getElementById("noxComments");

    if (!panel) {
        panel = document.createElement("div");
        panel.id = "noxComments";
        panel.innerHTML = `
            <div class="comments-box">
                <h3>NØX COMMENTS 💬</h3>
                <div id="commentList"></div>
                <div class="emoji-list">
                    <button>😀</button>
                    <button>😂</button>
                    <button>❤️</button>
                    <button>🔥</button>
                    <button>👏</button>
                    <button>😎</button>
                </div>
                <div class="comment-input">
                    <input id="commentText" placeholder="Пікір жаз...">
                    <button id="sendComment">➤</button>
                </div>
                <button id="closeComments">Жабу ✕</button>
            </div>
        `;
        document.body.appendChild(panel);

        panel.querySelectorAll(".emoji-list button").forEach(btn => {
            btn.onclick = () => {
                const input = document.getElementById("commentText");
                input.value += btn.textContent;
                input.focus();
            };
        });

        document.getElementById("closeComments").onclick = () => {
            panel.style.display = "none";
        };
    }

    panel.style.display = "flex";

    const list = document.getElementById("commentList");
    const input = document.getElementById("commentText");
    const send = document.getElementById("sendComment");

    const commentKey = "nox_comments_" + encodeURIComponent(card.dataset.src);
    let comments = [];

    try {
        comments = JSON.parse(localStorage.getItem(commentKey) || "[]");
        if (!Array.isArray(comments)) comments = [];
    } catch {
        comments = [];
    }

    function renderComments() {
        list.innerHTML = "";

        comments.forEach(comment => {
            const item = document.createElement("div");
            item.className = "nox-comment-item";

            const author = document.createElement("strong");
            author.textContent = "@" + comment.username;

            const message = document.createElement("p");
            message.textContent = comment.text;

            item.append(author, message);
            list.appendChild(item);
        });
    }

    renderComments();
    input.value = "";

    send.onclick = () => {
        const value = input.value.trim();
        if (!value) return;

        let username =
            localStorage.getItem(noxProfileKeys.nick) ||
            localStorage.getItem("nox_account_username") ||
            "guest";

        username = username.replace(/^@/, "").trim() || "guest";

        comments.push({
            username,
            text: value,
            time: Date.now()
        });

        localStorage.setItem(commentKey, JSON.stringify(comments));
        renderComments();
        input.value = "";
    };
}

// NØX PROFILE SYSTEM
const profileBtn = document.getElementById("profileBtn");
const profilePanel = document.getElementById("noxProfile");

profileBtn.onclick = () => {
    profilePanel.style.display = "block";

    document.getElementById("myVideoCount").textContent =
        document.querySelectorAll("#feed .video").length;
};

document.getElementById("closeProfile").onclick = () => {
    profilePanel.style.display = "none";
};

// AVATAR UPLOAD
const avatarInput = document.getElementById("avatarInput");

avatarInput.onchange = () => {
    const file = avatarInput.files[0];
    if (!file || !file.type.startsWith("image/")) return;

    document.getElementById("avatarPreview").src =
        URL.createObjectURL(file);
};

// EDIT PROFILE
document.getElementById("editProfile").onclick = () => {
    const name = prompt("Атыңды енгіз:");
    if (name === null) return;

    const nick = prompt("Никнейм енгіз:");
    if (nick === null) return;

    const bio = prompt("Өзің туралы жаз:");
    if (bio === null) return;

    document.getElementById("profileName").textContent = name;
    document.getElementById("profileNick").textContent =
        "@" + nick.replace(/^@/, "");
    document.getElementById("profileBio").textContent = bio;
};

console.log("NØX PROFILE ONLINE");

// NØX PROFILE AUTO SAVE
const noxProfileKeys = {
    name: "nox_profile_name",
    nick: "nox_profile_nick",
    bio: "nox_profile_bio",
    avatar: "nox_profile_avatar"
};

// LOAD SAVED PROFILE
const savedName = localStorage.getItem(noxProfileKeys.name);
const savedNick = localStorage.getItem(noxProfileKeys.nick);
const savedBio = localStorage.getItem(noxProfileKeys.bio);
const savedAvatar = localStorage.getItem(noxProfileKeys.avatar);

if (savedName) document.getElementById("profileName").textContent = savedName;
if (savedNick) document.getElementById("profileNick").textContent = savedNick;
if (savedBio) document.getElementById("profileBio").textContent = savedBio;
if (savedAvatar) document.getElementById("avatarPreview").src = savedAvatar;

// SAVE PROFILE TEXT
document.getElementById("editProfile").onclick = () => {
    const name = prompt("Атыңды енгіз:", document.getElementById("profileName").textContent);
    if (name === null) return;

    const nick = prompt("Никнейм енгіз:", document.getElementById("profileNick").textContent.replace(/^@/, ""));
    if (nick === null) return;

    const bio = prompt("Өзің туралы жаз:", document.getElementById("profileBio").textContent);
    if (bio === null) return;

    const cleanNick = "@" + nick.replace(/^@/, "");

    document.getElementById("profileName").textContent = name;
    document.getElementById("profileNick").textContent = cleanNick;
    document.getElementById("profileBio").textContent = bio;

    localStorage.setItem(noxProfileKeys.name, name);
    localStorage.setItem(noxProfileKeys.nick, cleanNick);
    localStorage.setItem(noxProfileKeys.bio, bio);
};

// SAVE AVATAR
document.getElementById("avatarInput").onchange = function() {
    const file = this.files[0];
    if (!file || !file.type.startsWith("image/")) return;

    if (file.size > 1500000) {
        alert("Сурет көлемі 1.5 MB-тан аспасын!");
        this.value = "";
        return;
    }

    const reader = new FileReader();
    reader.onload = () => {
        try {
            localStorage.setItem(noxProfileKeys.avatar, reader.result);
            document.getElementById("avatarPreview").src = reader.result;
            alert("NØX AVATAR SAVED!");
        } catch (error) {
            alert("Суретті сақтау мүмкін болмады.");
        }
    };
    reader.readAsDataURL(file);
};

console.log("NØX PROFILE AUTO SAVE READY");





// NØX PROFILE VIDEO RENDERER
function renderNoxProfileVideos(keys, emptyText) {
    const content = document.getElementById("profileContent");
    content.innerHTML = "";

    if (!keys.length) {
        content.textContent = emptyText;
        return;
    }

    keys.forEach(key => {
        try {
            const data = JSON.parse(key);
            const item = document.createElement("div");
            item.style.cssText =
                "background:#171722;padding:12px;margin:12px 0;border-radius:14px;text-align:left;";

            const video = document.createElement("video");
            video.src = data.src;
            video.controls = true;
            video.playsInline = true;
            video.preload = "metadata";
            video.style.cssText =
                "width:100%;max-height:300px;object-fit:contain;border-radius:10px;background:#000;";

            video.onerror = () => {
                video.style.display = "none";
                const error = document.createElement("p");
                error.textContent = "Бұл видео қайта жүктелмейді.";
                item.appendChild(error);
            };

            const author = document.createElement("b");
            author.textContent = data.author || "NØX creator";

            const caption = document.createElement("p");
            caption.textContent = data.caption || "";

            item.append(video, author, caption);
            content.appendChild(item);
        } catch (error) {
            console.error("NØX PROFILE VIDEO ERROR:", error);
        }
    });
}

// NØX LIKES SYSTEM V2
function getNoxLikes() {
    try {
        return JSON.parse(localStorage.getItem("nox_liked_videos") || "[]");
    } catch (e) {
        return [];
    }
}

function noxLikeKey(card) {
    return JSON.stringify({
        src: card.dataset.src,
        author: card.dataset.author,
        caption: card.dataset.caption
    });
}

function isNoxLiked(card) {
    return getNoxLikes().includes(noxLikeKey(card));
}

function updateNoxLike(card, liked) {
    let likes = getNoxLikes();
    const key = noxLikeKey(card);

    likes = likes.filter(item => item !== key);
    if (liked) likes.push(key);

    localStorage.setItem("nox_liked_videos", JSON.stringify(likes));
    document.getElementById("myLikeCount").textContent = likes.length;
}

function showNoxLikes() {
    const likes = getNoxLikes();
    document.getElementById("myLikeCount").textContent = likes.length;
    renderNoxProfileVideos(likes, "Әзірге лайк басылған видео жоқ ❤️");
}

document.querySelectorAll(".profile-tabs button")[1].onclick = showNoxLikes;
document.getElementById("myLikeCount").textContent = getNoxLikes().length;

console.log("NØX LIKES V2 READY");


// NØX SAVED SYSTEM
function getNoxSaved() {
    try {
        return JSON.parse(localStorage.getItem("nox_saved_videos") || "[]");
    } catch (e) {
        return [];
    }
}

function noxSavedKey(card) {
    return JSON.stringify({
        src: card.dataset.src,
        author: card.dataset.author,
        caption: card.dataset.caption
    });
}

function toggleNoxSaved(card, button) {
    const key = noxSavedKey(card);
    let saved = getNoxSaved();

    if (saved.includes(key)) {
        saved = saved.filter(item => item !== key);
        button.textContent = "🔖";
    } else {
        saved.push(key);
        button.textContent = "🔖 ✓";
    }

    localStorage.setItem("nox_saved_videos", JSON.stringify(saved));
    document.getElementById("mySavedCount").textContent = saved.length;
}

function restoreNoxSaved(card) {
    const button = card.querySelector(".save");
    if (button && getNoxSaved().includes(noxSavedKey(card))) {
        button.textContent = "🔖 ✓";
    }
}

function showNoxSaved() {
    const saved = getNoxSaved();
    document.getElementById("mySavedCount").textContent = saved.length;
    renderNoxProfileVideos(saved, "Әзірге сақталған видео жоқ 🔖");
}

document.querySelectorAll(".profile-tabs button")[3].onclick = showNoxSaved;
document.getElementById("mySavedCount").textContent = getNoxSaved().length;

console.log("NØX SAVED SYSTEM READY");


// NØX REPOST SYSTEM
function getNoxReposts() {
    try {
        return JSON.parse(localStorage.getItem("nox_reposted_videos") || "[]");
    } catch (e) {
        return [];
    }
}

function noxRepostKey(card) {
    return JSON.stringify({
        src: card.dataset.src,
        author: card.dataset.author,
        caption: card.dataset.caption
    });
}

function toggleNoxRepost(card, button) {
    const key = noxRepostKey(card);
    let reposts = getNoxReposts();

    if (reposts.includes(key)) {
        reposts = reposts.filter(item => item !== key);
        button.textContent = "🔁";
    } else {
        reposts.push(key);
        button.textContent = "🔁 ✓";
    }

    localStorage.setItem("nox_reposted_videos", JSON.stringify(reposts));
    const count = document.getElementById("myRepostCount");
    if (count) count.textContent = reposts.length;
}

function restoreNoxRepost(card) {
    const button = card.querySelector(".repost");
    if (button && getNoxReposts().includes(noxRepostKey(card))) {
        button.textContent = "🔁 ✓";
    }
}

function showNoxReposts() {
    const reposts = getNoxReposts();
    const count = document.getElementById("myRepostCount");
    if (count) count.textContent = reposts.length;
    renderNoxProfileVideos(reposts, "Әзірге Repost жоқ 🔁");
}

document.querySelectorAll(".profile-tabs button")[2].onclick = showNoxReposts;

// NØX ACCOUNTS FRONTEND V1
const NOX_API = "http://127.0.0.1:3000";

const authPanel = document.getElementById("noxAuth");
const authMessage = document.getElementById("authMessage");
const authUsername = document.getElementById("authUsername");
const authPassword = document.getElementById("authPassword");

document.getElementById("profileBtn").addEventListener("dblclick", () => {
    authPanel.style.display = "block";
    authMessage.textContent = "Welcome to NØX ACCOUNTS";
});

document.getElementById("authClose").onclick = () => {
    authPanel.style.display = "none";
};

async function noxAuthRequest(endpoint) {
    const username = authUsername.value.trim();
    const password = authPassword.value;

    authMessage.textContent = "Connecting...";

    try {
        const response = await fetch(NOX_API + endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username, password })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Request failed");
        }

        localStorage.setItem("nox_account_username", data.username);
        localStorage.setItem("nox_account_token", data.token);

        authMessage.textContent = "Welcome, @" + data.username + "!";
        document.getElementById("authTitle").textContent = "ACCOUNT ACTIVE";
        document.getElementById("logoutBtn").style.display = "block";

    } catch (error) {
        authMessage.textContent = error.message;
    }
}

document.getElementById("registerBtn").onclick = () =>
    noxAuthRequest("/api/register");

document.getElementById("loginBtn").onclick = () =>
    noxAuthRequest("/api/login");

document.getElementById("logoutBtn").onclick = () => {
    localStorage.removeItem("nox_account_token");
    localStorage.removeItem("nox_account_username");
    authMessage.textContent = "Logged out";
    document.getElementById("logoutBtn").style.display = "none";
    document.getElementById("authTitle").textContent = "Create account";
};


// NØX AUTO LOGIN CHECK
async function noxCheckAccount() {
    const token = localStorage.getItem("nox_account_token");
    if (!token) return;

    try {
        const response = await fetch(NOX_API + "/api/me", {
            headers: { Authorization: "Bearer " + token }
        });

        if (!response.ok) throw new Error("Session expired");

        const data = await response.json();
        localStorage.setItem("nox_account_username", data.username);

        authMessage.textContent = "Welcome back, @" + data.username + "!";
        document.getElementById("authTitle").textContent = "ACCOUNT ACTIVE";
        document.getElementById("logoutBtn").style.display = "block";
    } catch (error) {
        localStorage.removeItem("nox_account_token");
        localStorage.removeItem("nox_account_username");
    }
}

noxCheckAccount();

console.log("NØX ACCOUNTS FRONTEND READY");

// NØX ACCOUNT BUTTON CONNECTION
const openNoxAuthBtn = document.getElementById("openNoxAuth");

if (openNoxAuthBtn) {
    openNoxAuthBtn.onclick = () => {
        authPanel.style.display = "block";

        const username = localStorage.getItem("nox_account_username");

        if (username) {
            authMessage.textContent = "Welcome back, @" + username + "!";
            authTitle.textContent = "ACCOUNT ACTIVE";
            logoutBtn.style.display = "block";
        } else {
            authMessage.textContent = "Welcome to NØX ACCOUNTS";
        }
    };
}

const authTitle = document.getElementById("authTitle");
const logoutBtn = document.getElementById("logoutBtn");

console.log("NØX ACCOUNT BUTTON READY");



/* NØX CATEGORY FILTER */
document.querySelectorAll("#noxCategories button").forEach(button => {
    button.onclick = () => {
        activeCategory = button.dataset.category;

        document.querySelectorAll("#noxCategories button").forEach(b => {
            b.classList.toggle("active", b === button);
        });

        feed.scrollTop = 0;
        loadPixabayVideos(activeCategory, true);
    };
});

document.querySelector('#noxCategories [data-category="all"]')
    ?.classList.add("active");

console.log("NØX API CATEGORY FILTER READY");

// NØX SEARCH SYSTEM — IMPROVED
const searchButton = document.querySelector(".search");

searchButton?.addEventListener("click", () => {
    document.getElementById("noxSearch")?.remove();

    const box = document.createElement("div");
    box.id = "noxSearch";
    box.innerHTML = `
        <div class="nox-search-panel">
            <button id="closeNoxSearch">✕</button>
            <h2>◈ NØX SEARCH</h2>
            <input id="noxSearchInput" placeholder="Видео немесе автор іздеу...">
            <p id="noxSearchCount">Іздеу үшін сөз енгізіңіз.</p>
            <div id="noxSearchResults"></div>
        </div>
    `;
    document.body.appendChild(box);

    const input = box.querySelector("#noxSearchInput");
    const results = box.querySelector("#noxSearchResults");
    const count = box.querySelector("#noxSearchCount");

    box.querySelector("#closeNoxSearch").onclick = () => {
        document.querySelectorAll("#feed .video").forEach(v => v.style.display = "");
        box.remove();
    };

    input.addEventListener("input", () => {
        const query = input.value.toLowerCase().trim();
        const videos = [...document.querySelectorAll("#feed .video")];
        let found = 0;

        videos.forEach(video => {
            const match = !query || video.innerText.toLowerCase().includes(query);
            video.style.display = match ? "" : "none";

            if (query && match) found++;
        });

        count.textContent = query
            ? `Табылған видео: ${found}`
            : "Іздеу үшін сөз енгізіңіз.";

        results.textContent = query && found === 0
            ? "Ештеңе табылмады. Басқа сөз енгізіп көр."
            : "";
    });

    input.focus();
});

console.log("NØX SEARCH SYSTEM READY");

// NØX CAMERA SYSTEM
let noxCameraStream = null;
let noxRecorder = null;
let noxChunks = [];
let noxFacing = "environment";

uploadBtn.onclick = () => {
    const choice = document.createElement("div");
    choice.id = "noxCameraChoice";
    choice.innerHTML = `
        <div class="nox-camera-box">
            <h2>NØX CREATE</h2>
            <button id="noxOpenCamera">📸 Open Camera</button>
            <button id="noxChooseVideo">🎬 Choose Video</button>
            <button id="noxCloseChoice">✕ Close</button>
        </div>
    `;
    document.body.appendChild(choice);

    document.getElementById("noxOpenCamera").onclick = () => {
        choice.remove();
        openNoxCamera();
    };

    document.getElementById("noxChooseVideo").onclick = () => {
        choice.remove();
        videoInput.click();
    };

    document.getElementById("noxCloseChoice").onclick = () => choice.remove();
};

async function openNoxCamera() {
    const modal = document.createElement("div");
    modal.id = "noxCameraModal";
    modal.innerHTML = `
        <div class="nox-camera-box">
            <h2>NØX CAMERA</h2>
            <video id="noxCameraPreview" autoplay muted playsinline></video>

            <select id="noxCameraFilter">
                <option value="none">Normal</option>
                <option value="neon">Neon</option>
                <option value="vintage">Vintage</option>
                <option value="bw">Black & White</option>
            </select>

            <div class="nox-camera-controls">
                <button id="noxSwitchCamera">🔄</button>
                <button id="noxRecord">🔴 RECORD</button>
                <button id="noxCloseCamera">✕</button>
            </div>
        </div>
    `;
    document.body.appendChild(modal);

    const preview = document.getElementById("noxCameraPreview");
    const filter = document.getElementById("noxCameraFilter");
    const recordBtn = document.getElementById("noxRecord");

    filter.onchange = () => {
        const filters = {
            none: "none",
            neon: "saturate(2) contrast(1.3) hue-rotate(15deg)",
            vintage: "sepia(.65) contrast(1.1)",
            bw: "grayscale(1)"
        };
        preview.style.filter = filters[filter.value];
    };

    async function startCamera() {
        try {
            if (noxCameraStream) {
                noxCameraStream.getTracks().forEach(track => track.stop());
            }

            noxCameraStream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: noxFacing },
                audio: true
            });

            preview.srcObject = noxCameraStream;
        } catch (error) {
            alert("Камера ашылмады. Рұқсатты тексер.");
        }
    }

    await startCamera();

    document.getElementById("noxSwitchCamera").onclick = async () => {
        noxFacing = noxFacing === "environment" ? "user" : "environment";
        await startCamera();
    };

    recordBtn.onclick = () => {
        if (!noxCameraStream) return;

        if (!noxRecorder || noxRecorder.state === "inactive") {
            noxChunks = [];

            const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp8")
                ? "video/webm;codecs=vp8"
                : "video/webm";

            noxRecorder = new MediaRecorder(noxCameraStream, { mimeType: mime });

            noxRecorder.ondataavailable = event => {
                if (event.data.size > 0) noxChunks.push(event.data);
            };

            noxRecorder.onstop = () => {
                const blob = new Blob(noxChunks, { type: "video/webm" });
                const url = URL.createObjectURL(blob);

                addVideo(url, "@nox_creator", "Created with NØX CAMERA");
                feed.lastElementChild.scrollIntoView({ behavior: "smooth" });
            };

            noxRecorder.start();
            recordBtn.textContent = "⏹ STOP";
        } else {
            noxRecorder.stop();
            recordBtn.textContent = "🔴 RECORD";
        }
    };

    document.getElementById("noxCloseCamera").onclick = () => {
        if (noxRecorder && noxRecorder.state === "recording") {
            noxRecorder.stop();
        }

        if (noxCameraStream) {
            noxCameraStream.getTracks().forEach(track => track.stop());
            noxCameraStream = null;
        }

        modal.remove();
    };
}

console.log("NØX CAMERA SYSTEM READY");

// NØX INBOX SYSTEM — LOCAL MESSAGES
const inboxButton = document.getElementById("noxInboxBtn");

inboxButton?.addEventListener("click", () => {
    document.getElementById("noxInbox")?.remove();

    const inbox = document.createElement("section");
    inbox.id = "noxInbox";

    inbox.innerHTML = `
        <div class="nox-inbox-header">
            <button id="closeNoxInbox">←</button>
            <h2>NØX INBOX</h2>
        </div>

        <div class="nox-inbox-tabs">
            <button class="active" data-tab="activity">Activity</button>
            <button data-tab="messages">Messages</button>
        </div>

        <div id="noxInboxContent"></div>
    `;

    document.body.appendChild(inbox);

    const content = inbox.querySelector("#noxInboxContent");

    inbox.querySelector("#closeNoxInbox").onclick = () => inbox.remove();

    function getMessages() {
        try {
            const data = JSON.parse(localStorage.getItem("nox_inbox_messages") || "[]");
            return Array.isArray(data) ? data : [];
        } catch {
            return [];
        }
    }

    function showActivity() {
        content.innerHTML = `
            <p class="nox-inbox-empty">
                Әзірге жаңа белсенділік жоқ.
            </p>
        `;
    }

    function showMessages() {
        const messages = getMessages();

        content.innerHTML = `
            <div id="noxMessageList"></div>
            <div class="nox-message-input">
                <input id="noxMessageText" placeholder="Хабарлама жаз...">
                <button id="noxSendMessage">➤</button>
            </div>
        `;

        const list = content.querySelector("#noxMessageList");

        messages.forEach(message => {
            const item = document.createElement("div");
            item.className = "nox-message-item";

            const author = document.createElement("strong");
            author.textContent = "@" + message.username;

            const text = document.createElement("p");
            text.textContent = message.text;

            const time = document.createElement("small");
            time.textContent = new Date(message.time).toLocaleString();

            item.append(author, text, time);
            list.appendChild(item);
        });

        content.querySelector("#noxSendMessage").onclick = () => {
            const input = content.querySelector("#noxMessageText");
            const value = input.value.trim();

            if (!value) return;

            const username =
                localStorage.getItem("noxProfileNick") ||
                localStorage.getItem("nox_profile_nick") ||
                localStorage.getItem("nox_account_username") ||
                "guest";

            messages.push({
                username: username.replace(/^@/, ""),
                text: value,
                time: Date.now()
            });

            localStorage.setItem("nox_inbox_messages", JSON.stringify(messages));
            showMessages();
        };
    }

    inbox.querySelectorAll("[data-tab]").forEach(tab => {
        tab.onclick = () => {
            inbox.querySelectorAll("[data-tab]").forEach(button =>
                button.classList.toggle("active", button === tab)
            );

            if (tab.dataset.tab === "messages") showMessages();
            else showActivity();
        };
    });

    showActivity();
});

console.log("NØX INBOX SYSTEM READY");
