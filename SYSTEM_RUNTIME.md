Panel Profits operates across three active environments that together form a single system.

The GitHub repository represents the canonical codebase. It contains the application layer, system definitions, SQL logic, and integration points required to understand and extend the system.

Linode functions as the execution layer. It is responsible for ingestion, data transformation, and pipeline operations. This includes scraping, normalization, and batch processing. The working directory on Linode contains the full ingestion engine and raw data handling components.

Supabase acts as the canonical data layer. All identity, pricing, and simulation structures ultimately resolve here. It is the system of record.

Replit currently hosts the active application interface. This includes the dashboard, widget system, and user-facing components. It is the most immediate way to experience the system visually.

These environments are already connected conceptually, but not yet unified into a single deployment architecture. The next phase of development is consolidation, not invention.

The system exists. It needs to be wired into a stable runtime.
