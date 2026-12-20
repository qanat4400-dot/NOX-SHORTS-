const feed = document.getElementById("feed");
const uploadBtn = document.getElementById("uploadBtn");
const videoInput = document.getElementById("videoInput");

feed.innerHTML = "";

const videos = [
    {
        src: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
        author: "@nox_nature",
        caption: "Beautiful nature 🌸"
    },
    {
        src: "https://media.w3.org/2010/05/bunny/trailer.mp4",
        author: "@nox_movies",
        caption: "Big Buck Bunny 🐰"
    },
    {
        src: "https://media.w3.org/2010/05/sintel/trailer.mp4",
        author: "@nox_cinema",
        caption: "Sintel 🎬"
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

function addVideo(src, author, caption) {
    const card = document.createElement("div");
    card.className = "video";
    card.dataset.src = src;
    card.dataset.author = author;
    card.dataset.caption = caption;

    card.innerHTML = `
        <video muted loop playsinline preload="metadata"></video>
        <div class="video-info">
            <h2>${author}</h2>
            <p>${caption}</p>
        </div>
        <div class="actions">
            <button class="like">♡ <small>0</small></button>
            <button class="comment">💬</button>
            <button class="share">↗</button>
            <button class="sound">🔇</button>
            <button class="save">🔖</button>
            <button class="repost">🔁</button>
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

    const repostBtn = card.querySelector(".repost");
    repostBtn.onclick = () => toggleNoxRepost(card, repostBtn);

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

    card.querySelector(".share").onclick = async () => {
        const shareData = {
            title: "NØX SHORTS",
            text: author + " — " + caption,
            url: location.href
        };

        if (navigator.share) {
            try {
                await navigator.share(shareData);
            } catch (error) {
                console.log("Share cancelled");
            }
        } else if (navigator.clipboard) {
            try {
                await navigator.clipboard.writeText(location.href);
                alert("NØX SHORTS сілтемесі көшірілді!");
            } catch (error) {
                alert("Сілтемені көшіру мүмкін болмады.");
            }
        } else {
            prompt("Сілтемені көшір:", location.href);
        }
    };

    feed.appendChild(card);
    restoreNoxSaved(card);
    restoreNoxRepost(card);
    observer.observe(card);
}

videos.forEach(v => addVideo(v.src, v.author, v.caption));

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

// NØX INFINITE VIDEO FEED
let nextBatch = 1;

feed.addEventListener("scroll", () => {
    const nearBottom =
        feed.scrollTop + feed.clientHeight >= feed.scrollHeight - 500;

    if (nearBottom) {
        videos.forEach(v => {
            addVideo(
                v.src,
                v.author,
                v.caption + " • " + nextBatch
            );
        });

        nextBatch++;
        console.log("NØX: MORE VIDEOS LOADED");
    }
});


// NØX COMMENTS SYSTEM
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
    list.innerHTML = "";

    if (!card.noxComments) card.noxComments = [];

    card.noxComments.forEach(comment => {
        const item = document.createElement("p");
        item.textContent = comment;
        list.appendChild(item);
    });

    const input = document.getElementById("commentText");
    input.value = "";

    document.getElementById("sendComment").onclick = () => {
        const value = input.value.trim();
        if (!value) return;

        card.noxComments.push(value);

        const item = document.createElement("p");
        item.textContent = value;
        list.appendChild(item);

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
    const content = document.getElementById("profileContent");
    const likes = getNoxLikes();

    document.getElementById("myLikeCount").textContent = likes.length;
    content.innerHTML = "";

    if (!likes.length) {
        content.textContent = "Әзірге лайк басылған видео жоқ ❤️";
        return;
    }

    likes.forEach(key => {
        const video = JSON.parse(key);
        const item = document.createElement("div");
        item.style.cssText = "background:#171722;padding:14px;margin:10px 0;border-radius:12px;text-align:left;";
        const author = document.createElement("b");
        author.textContent = video.author;
        const caption = document.createElement("p");
        caption.textContent = video.caption;
        item.append(author, caption);
        content.appendChild(item);
    });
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
    const content = document.getElementById("profileContent");
    const saved = getNoxSaved();

    document.getElementById("mySavedCount").textContent = saved.length;
    content.innerHTML = "";

    if (!saved.length) {
        content.textContent = "Әзірге сақталған видео жоқ 🔖";
        return;
    }

    saved.forEach(key => {
        const video = JSON.parse(key);
        const item = document.createElement("div");
        item.style.cssText = "background:#171722;padding:14px;margin:10px 0;border-radius:12px;text-align:left;";
        const author = document.createElement("b");
        author.textContent = video.author;
        const caption = document.createElement("p");
        caption.textContent = video.caption;
        item.append(author, caption);
        content.appendChild(item);
    });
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
    const content = document.getElementById("profileContent");
    const reposts = getNoxReposts();
    content.innerHTML = "";

    if (!reposts.length) {
        content.textContent = "Әзірге Repost жоқ 🔁";
        return;
    }

    reposts.forEach(key => {
        const video = JSON.parse(key);
        const item = document.createElement("div");
        item.style.cssText = "background:#171722;padding:14px;margin:10px 0;border-radius:12px;text-align:left;";
        const author = document.createElement("b");
        author.textContent = video.author;
        const caption = document.createElement("p");
        caption.textContent = video.caption;
        item.append(author, caption);
        content.appendChild(item);
    });
}

document.querySelectorAll(".profile-tabs button")[2].onclick = showNoxReposts;
