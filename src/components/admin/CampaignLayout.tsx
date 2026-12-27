// Keep the headline in the existing body markup so scheduled sends and
// retries preserve the layout without a separate database field.
export default function CampaignLayout({ body, onChange }: {
  body: string;
  onChange: (body: string) => void;
}) {
  const announcement = /^# .+(?:\r?\n\s*\r?\n|$)/.test(body.trim());
  return (
    <div className="mb-3 text-xs text-stone-300">
      <button
        type="button"
        className="mb-1 rounded-full bg-brand-mint px-3 py-2 font-semibold text-brand-brown"
        onClick={() => onChange(announcement
          ? body.trimStart().slice(2)
          : `# Your headline\n\n${body}`)}
      >
        {announcement ? "Switch to letter" : "Add announcement headline"}
      </button>
      <p>{announcement
        ? "Edit the first line after #. Leave a blank line before the message. Switching to letter keeps the headline as plain text."
        : "Letter layout. Add a headline for a larger title above the message."}</p>
    </div>
  );
}
