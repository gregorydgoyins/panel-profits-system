import type { Express } from "express";

export function registerMarvelMapsRoutes(app: Express) {
  // Get top Marvel maps from Pinecone
  app.get("/api/marvelmaps/top", async (req, res) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 8;
      
      // Mock data - in production this would query Pinecone's core 024-dim db
      const marvelmaps = [
        {
          id: "mm-1",
          name: "Avengers Alliance",
          universe: "Marvel Cinematic Universe",
          connectionCount: 47,
          keyCharacters: ["Iron Man", "Captain America", "Thor"],
          significance: 95
        },
        {
          id: "mm-2",
          name: "X-Men Genesis",
          universe: "Mutant Universe",
          connectionCount: 52,
          keyCharacters: ["Wolverine", "Professor X", "Cyclops"],
          significance: 92
        },
        {
          id: "mm-3",
          name: "Spider-Verse Network",
          universe: "Spider-Man Multiverse",
          connectionCount: 38,
          keyCharacters: ["Spider-Man", "Miles Morales", "Venom"],
          significance: 88
        },
        {
          id: "mm-4",
          name: "Guardians Network",
          universe: "Cosmic Marvel",
          connectionCount: 25,
          keyCharacters: ["Star-Lord", "Gamora", "Rocket"],
          significance: 85
        },
        {
          id: "mm-5",
          name: "Doctor Strange Realm",
          universe: "Mystical Dimension",
          connectionCount: 18,
          keyCharacters: ["Doctor Strange", "Wong", "Scarlet Witch"],
          significance: 82
        },
        {
          id: "mm-6",
          name: "Black Panther Dynasty",
          universe: "African Nation",
          connectionCount: 22,
          keyCharacters: ["Black Panther", "Shuri", "Okoye"],
          significance: 80
        },
        {
          id: "mm-7",
          name: "Fantastic Four Legacy",
          universe: "Science Universe",
          connectionCount: 31,
          keyCharacters: ["Mr. Fantastic", "Invisible Woman", "The Thing"],
          significance: 78
        },
        {
          id: "mm-8",
          name: "Daredevil Network",
          universe: "Street Level",
          connectionCount: 28,
          keyCharacters: ["Daredevil", "Black Widow", "Luke Cage"],
          significance: 75
        }
      ];
      
      res.json({
        success: true,
        data: marvelmaps.slice(0, limit),
        count: limit
      });
    } catch (error) {
      console.error('Error fetching marvel maps:', error);
      res.status(500).json({ 
        success: false, 
        error: "Failed to fetch marvel maps",
        data: [],
        count: 0
      });
    }
  });
}
