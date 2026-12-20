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
        </div>
    `;

    const video = card.querySelector("video");
    video.src = src;

    let liked = false;
    const soundBtn = card.querySelector(".sound");

    soundBtn.onclick = () => {
        video.muted = !video.muted;
        soundBtn.textContent = video.muted ? "🔇" : "🔊";
    };

    card.querySelector(".like").onclick = function() {
        liked = !liked;
        this.innerHTML = liked ? "♥ <small>1</small>" : "♡ <small>0</small>";
        this.style.color = liked ? "#ff315b" : "white";
    };

    card.querySelector(".comment").onclick = () => openComments(card);

    card.querySelector(".share").onclick = () => {
        if (navigator.clipboard) {
            navigator.clipboard.writeText(location.href);
        }
    };

    feed.appendChild(card);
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
