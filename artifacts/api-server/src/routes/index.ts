import { Router, type IRouter } from "express";
import healthRouter from "./health";
import uploadRouter from "./upload";
import protectedRouter from "./protected";
import advancedQrRouter from "./advanced-qr";

const router: IRouter = Router();

router.use(healthRouter);
router.use(uploadRouter);
router.use(protectedRouter);
router.use(advancedQrRouter);

export default router;
