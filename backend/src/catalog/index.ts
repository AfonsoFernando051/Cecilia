/** Interface pública do módulo de catálogo. */
export { CatalogModule } from './catalog.module';
export { CatalogReferences, type CurrentVersion } from './application/catalog-references';
export { CatalogReview } from './application/catalog-review';
export { LinkGaps } from './application/link-gaps';
export { PublishedCatalog } from './application/published-catalog';
export { songLinksSchema } from './api/song-links.schema';
export { songTagsSchema } from './api/song-tags.schema';
export { versionChoiceSchema } from './api/version-choice.schema';
export { songSubmissionSchema } from './api/song-submission.schema';
export { CatalogIntake } from './application/catalog-intake';
