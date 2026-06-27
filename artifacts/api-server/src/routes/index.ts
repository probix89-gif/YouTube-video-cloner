import { Router, type IRouter } from "express";
import healthRouter from "./health";
import settingsRouter from "./settings";
import jobsRouter from "./jobs";
import aiRouter from "./ai";

const router: IRouter = Router();

router.use(healthRouter);
router.use(settingsRouter);
router.use(jobsRouter);
router.use(aiRouter);

export default router;
