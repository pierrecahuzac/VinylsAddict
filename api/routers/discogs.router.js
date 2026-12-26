import { Router } from "express";
import { DiscogsController } from "../controllers/discogs.controller.js";
import { AuthMiddleWare } from "../middleware/auth.middleware.js";

const router = Router();

router.get("/search", DiscogsController.search);
router.get("/releases/:id", DiscogsController.getRelease);
router.get("/image", DiscogsController.getImage);
router.get("/editions", DiscogsController.getEditions);
router.get("/price", AuthMiddleWare.checkToken, DiscogsController.getPrice);
router.get(
  "/collection-value",
  AuthMiddleWare.checkToken,
  DiscogsController.getCollectionValue,
);
router.post(
  "/collection/import",
  AuthMiddleWare.checkToken,
  DiscogsController.importCollection,
);

export default router;
