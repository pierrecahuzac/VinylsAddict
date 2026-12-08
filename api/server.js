import 'dotenv/config';
import express from "express";
import mainRouter from "./routers/index.js";
import { errorHandler } from "./middleware/error.middleware.js";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import rateLimit from 'express-rate-limit';

const app = express();

app.set("trust proxy", 1);

app.use(helmet({
  crossOriginResourcePolicy: false,
}));
app.use(cookieParser());
app.use(express.json());
app.use('/uploads', express.static('uploads'));
app.disable("x-powered-by");


const isDev = process.env.NODE_ENV === "development";

const devOrigins = (process.env.AUTHORIZED_IPS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const prodOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const allowedOrigins = isDev ? devOrigins : prodOrigins;

const corsOptions = {
  origin: allowedOrigins.length ? allowedOrigins : (isDev ? true : false),
  methods: ["GET", "POST", "PUT", "DELETE"],
  exposedHeaders: ["X-Total-Count"],
  credentials: true,
};
app.use(cors(corsOptions));

// Limite globale généreuse : une simple navigation dans le catalogue enchaîne
// plusieurs dizaines de requêtes (albums, métadonnées, collection, wishlist…).
// On protège contre l'abus sans bloquer un usage normal (ni plusieurs utilisateurs
// derrière une même IP).
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isDev ? 10000 : 3000,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Trop de requêtes, merci de réessayer dans quelques minutes." },
});
app.use(globalLimiter);

// Limite stricte uniquement sur l'authentification (anti brute-force).
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isDev ? 100 : 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Trop de tentatives, merci de réessayer dans quelques minutes." },
});
app.use(
  [
    "/api/users/login",
    "/api/users/signup",
    "/api/users/forgot-password",
    "/api/users/reset-password",
  ],
  authLimiter,
);


app.use(mainRouter);

app.use(errorHandler);

const port = process.env.PORT || 33000;
app.listen(port, () => {
  console.log(`API lancée sur le port ${port}`);
});