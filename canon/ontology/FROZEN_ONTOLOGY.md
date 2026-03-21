# Frozen Asset Ontology (Final, Closed)

This ontology is closed. Anything not listed here does not exist in Panel Profits.

## A. Primary Equity (L0)
- Comic Issue

## B. Equity Subtypes (L1)
- KEY_ISSUE_MAJOR
- KEY_ISSUE_MINOR
- VARIANT (all types: foil, sketch, virgin, incentive, store exclusive, standard)
- FOREIGN_EDITION
- ERROR_PRINT
- LIMITED_EDITION
- ORIGINAL_ART
- COVER_ART
- PEDIGREE
- CONVENTION_EXCLUSIVE
- PROOF
- ASHCAN
- TREASURY
- MAGAZINE
- DIGEST
- ANIMATION_CEL
- PRINTING_PLATE
- COMMISSION

## C. Composite / Exposure (L2)
- CHARACTER (e.g., Superman Exposure)
- VILLAIN (e.g., Lex Luthor Exposure)
- TEAM (e.g., X-Men Exposure)
- LOCATION (e.g., Metropolis Exposure)
- STRONGHOLD (e.g., Fortress of Solitude)
- ARTIFACT (e.g., Kryptonian artifacts)
- FRANCHISE (e.g., DC Universe)
- UNIVERSE (e.g., Marvel 616)
- STORY_ARC (e.g., Death of Superman)
- EVENT (e.g., Crisis on Infinite Earths)
- PEDIGREE (e.g., Mile High Collection)
- ROGUES_GALLERY (e.g., Batman's rogues)

## D. Funds & Baskets (L3)
- FUND
- ETF
- BASKET

## E. Indices (L4)
- CENSUS_POPULATION
- SPECULATION_HEAT
- MOVIE_IMPACT
- AUCTION_TRENDS
- GRADING_VOLUME
- CONVENTION_SALES
- VOLATILITY

## F. Credit / Debt (L5)
- PUBLISHER_BOND
- MUNICIPAL_BOND
- JUNK_BOND
- ROYALTY_NOTE
- ADAPTATION_NOTE
- LICENSING_NOTE

## G. Derivatives (L6)
- CALL
- PUT
- FUTURE
- FORWARD
- MOVIE_FUTURE
- KEY_ISSUE_FUTURE
- CENSUS_OPTION

## H. Swaps / Structured (L7)
- CREDIT_DEFAULT_SWAP
- GRADE_UPGRADE_SWAP
- VOLATILITY_SWAP
- STRUCTURED_NOTE

## Rules (Binding)
1. No asset outside this list may be created
2. No asset may reference upward or laterally
3. No composite/exposure may invent value — only derive from constituents
4. No fund may define eligibility or value — it only holds
5. No index may be traded directly unless wrapped in a fund
6. No debt instrument may reference primary equity directly
7. No derivative may reference another derivative
8. No swap may reference primary equity
9. Execution costs are POST_EQUITY_PRE_WAV only, never canon
10. Historical values are immutable — append-only, no overwrites
