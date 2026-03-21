import { Router } from "express";
const router = Router();
router.get("/status", (req, res) => {
    res.json({
        wyrm: "ready",
        goldenEgg: "ready",
        rottenEgg: "ready",
        newsPipeline: "ready",
        videoPipeline: "ready",
        podcastPipeline: "ready",
        narrativeIndexer: "ready",
        arcMapper: "ready",
        storyMatrix: "ready",
        marvelMap: "ready",
        otherHeroMaps: "ready",
        imageScraper: "ready"
    });
});
export default router;
