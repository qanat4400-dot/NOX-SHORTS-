const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const fs = require("fs");
const path = require("path");
require("dotenv").config();

const app = express();
app.use(express.json({ limit: "20kb" }));

const allowedOrigins = [
    "https://qanat4400-dot.github.io",
    "http://127.0.0.1:8090"
];

app.use(cors({
    origin: allowedOrigins
}));

const DB = path.join(__dirname, "users.json");

function getUsers() {
    if (!fs.existsSync(DB)) {
        fs.writeFileSync(DB, "[]");
    }
    return JSON.parse(fs.readFileSync(DB, "utf8"));
}

function saveUsers(users) {
    fs.writeFileSync(DB, JSON.stringify(users, null, 2));
}

function createToken(user) {
    return jwt.sign(
        { id: user.id, username: user.username },
        process.env.JWT_SECRET,
        { expiresIn: "7d" }
    );
}

app.get("/", (req, res) => {
    res.json({
        name: "NØX ACCOUNTS",
        status: "ONLINE",
        version: "1.0"
    });
});

app.post("/api/register", async (req, res) => {
    try {
        const username = String(req.body.username || "").trim().toLowerCase();
        const password = String(req.body.password || "");

        if (!/^[a-z0-9_]{3,20}$/.test(username)) {
            return res.status(400).json({
                error: "Username 3-20 таңба болуы керек."
            });
        }

        if (password.length < 8 || password.length > 72) {
            return res.status(400).json({
                error: "Құпиясөз 8-72 таңба болуы керек."
            });
        }

        const users = getUsers();

        if (users.some(u => u.username === username)) {
            return res.status(409).json({
                error: "Бұл username бос емес."
            });
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const user = {
            id: require("crypto").randomUUID(),
            username,
            passwordHash,
            createdAt: new Date().toISOString()
        };

        users.push(user);
        saveUsers(users);

        res.status(201).json({
            message: "NØX аккаунты жасалды!",
            token: createToken(user),
            username: user.username
        });
    } catch (error) {
        res.status(500).json({ error: "Сервер қатесі." });
    }
});

app.post("/api/login", async (req, res) => {
    try {
        const username = String(req.body.username || "").trim().toLowerCase();
        const password = String(req.body.password || "");

        const user = getUsers().find(u => u.username === username);

        if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
            return res.status(401).json({
                error: "Username немесе құпиясөз қате."
            });
        }

        res.json({
            message: "Кіру сәтті!",
            token: createToken(user),
            username: user.username
        });
    } catch (error) {
        res.status(500).json({ error: "Сервер қатесі." });
    }
});

app.get("/api/me", (req, res) => {
    const auth = req.headers.authorization || "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";

    try {
        const data = jwt.verify(token, process.env.JWT_SECRET);
        res.json({
            id: data.id,
            username: data.username
        });
    } catch {
        res.status(401).json({ error: "Кіру қажет." });
    }
});


// NØX PIXABAY VIDEO API
const pixabayCache = new Map();

app.get("/api/videos", async (req, res) => {
    try {
        const key = process.env.PIXABAY_API_KEY;
        if (!key) {
            return res.status(503).json({ error: "Pixabay key missing" });
        }

        const categories = {
            all: null,
            nature: "nature",
            animals: "animals",
            cars: "transportation",
            gaming: "computer",
            sport: "sports"
        };

        const category = String(req.query.category || "all").toLowerCase();
        if (!(category in categories)) {
            return res.status(400).json({ error: "Unknown category" });
        }

        const page = Math.max(1, Math.min(50, Number(req.query.page) || 1));
        const cacheKey = `${category}-${page}`;
        const cached = pixabayCache.get(cacheKey);

        if (cached && Date.now() - cached.time < 86400000) {
            return res.json(cached.data);
        }

        const params = new URLSearchParams({
            key,
            page: String(page),
            per_page: "10",
            safesearch: "true"
        });

        if (categories[category]) {
            params.set("category", categories[category]);
        }

        const response = await fetch(
            "https://pixabay.com/api/videos/?" + params
        );

        if (!response.ok) {
            return res.status(502).json({
                error: "Pixabay API error",
                status: response.status
            });
        }

        const data = await response.json();

        const result = {
            totalHits: data.totalHits || 0,
            videos: (data.hits || []).map(hit => {
                const quality = hit.videos.small?.url
                    ? hit.videos.small
                    : hit.videos.medium;

                return {
                    id: hit.id,
                    src: quality?.url || "",
                    author: "@ " + (hit.user || "Pixabay creator"),
                    caption: hit.tags || "Pixabay video",
                    thumbnail: quality?.thumbnail || "",
                    source: hit.pageURL,
                    category
                };
            }).filter(video => video.src)
        };

        pixabayCache.set(cacheKey, {
            time: Date.now(),
            data: result
        });

        res.json(result);

    } catch (error) {
        console.error("Pixabay:", error.message);
        res.status(500).json({ error: "Video search failed" });
    }
});


// NØX YOUTUBE VIDEO API
const youtubeCache = new Map();

app.get("/api/youtube", async (req, res) => {
    try {
        const key = process.env.YOUTUBE_API_KEY;

        if (!key) {
            return res.status(503).json({ error: "YouTube key missing" });
        }

        const queries = {
            all: "popular videos",
            nature: "beautiful nature shorts",
            animals: "cute animals shorts",
            cars: "cars shorts",
            gaming: "gaming shorts",
            sport: "sports highlights shorts"
        };

        const category = String(req.query.category || "all").toLowerCase();

        if (!(category in queries)) {
            return res.status(400).json({ error: "Unknown category" });
        }

        const pageToken = String(req.query.pageToken || "");
        const cacheKey = category + "-" + pageToken;
        const cached = youtubeCache.get(cacheKey);

        if (cached && Date.now() - cached.time < 21600000) {
            return res.json(cached.data);
        }

        const params = new URLSearchParams({
            key,
            part: "snippet",
            type: "video",
            q: queries[category],
            maxResults: "10",
            videoEmbeddable: "true",
            safeSearch: "strict",
            regionCode: "KZ"
        });

        if (pageToken) params.set("pageToken", pageToken);

        const response = await fetch(
            "https://www.googleapis.com/youtube/v3/search?" + params
        );

        const data = await response.json();

        if (!response.ok) {
            console.error("YouTube API error:", data.error?.message);
            return res.status(502).json({
                error: "YouTube API request failed"
            });
        }

        const result = {
            videos: (data.items || [])
                .filter(item => item.id?.videoId)
                .map(item => ({
                    id: item.id.videoId,
                    title: item.snippet.title,
                    author: "@ " + item.snippet.channelTitle,
                    caption: item.snippet.title,
                    thumbnail: item.snippet.thumbnails?.medium?.url || "",
                    embedUrl: "https://www.youtube-nocookie.com/embed/" + item.id.videoId,
                    source: "https://www.youtube.com/watch?v=" + item.id.videoId,
                    category
                })),
            nextPageToken: data.nextPageToken || null
        };

        youtubeCache.set(cacheKey, {
            time: Date.now(),
            data: result
        });

        res.json(result);

    } catch (error) {
        console.error("YouTube:", error.message);
        res.status(500).json({ error: "YouTube search failed" });
    }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, "0.0.0.0", () => {
    console.log("NØX ACCOUNTS SERVER ONLINE");
    console.log("PORT:", PORT);
});
