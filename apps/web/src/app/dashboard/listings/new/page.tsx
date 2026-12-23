import { ListingEditorForm } from '@/features/listings/listing-editor-form';

export default function NewListingPage() {
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink-primary">List a Stay on StayFinder</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Enter factual property details, refine the map pin, and optionally use the AI Listing
          Writer to generate fact-checked copy.
        </p>
      </div>
      <ListingEditorForm mode="create" />
    </div>
  );
}
