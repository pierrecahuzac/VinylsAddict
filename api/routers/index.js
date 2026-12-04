import { Router } from "express";

import GenreRouter from "./genre.router.js";
import StyleRouter from "./style.router.js";
import ConditionRouter from "./condition.router.js";
import FormatRouter from "./format.router.js";
import VariantRouter from "./variant.router.js";
import AlbumRouter from "./album.router.js";
import UserRouter from "./user.router.js";
import MetadataRouter from "./metadata.router.js";
import wishlistRouter from "./wishlist.router.js";
import CollectionRouter from "./collection.router.js";
import DiscogsRouter from "./discogs.router.js";

const router = Router();

router.get("/", (req, res) => {
  res.json({ message: "Bienvenue sur l'API de Vinyls Addict" });
});

router.use("/api/genres", GenreRouter);
router.use("/api/styles", StyleRouter);
router.use("/api/conditions", ConditionRouter);
router.use("/api/formats", FormatRouter);
router.use("/api/variants", VariantRouter);
router.use("/api/albums", AlbumRouter);
router.use("/api/collections", CollectionRouter);
router.use("/api/users", UserRouter);
router.use("/api/metadatas", MetadataRouter);
router.use("/api/wishlists", wishlistRouter);
router.use("/api/discogs", DiscogsRouter);

export default router;