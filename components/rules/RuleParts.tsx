import { renderInline } from '@/lib/cms/inline';
import type { RuleItem } from '@/lib/cms/pageTypes';

export function PdfDownload({ filename }: { filename: string }) {
  const slug = filename.replace('.pdf', '');
  return (
    <a href={`/api/rules/pdf/${slug}`} download={filename} className="rules-download-btn">
      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        <path d="M.5 9.9a.5.5 0 0 1 .5.5v2.5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-2.5a.5.5 0 0 1 1 0v2.5a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2v-2.5a.5.5 0 0 1 .5-.5z"/>
        <path d="M7.646 11.854a.5.5 0 0 0 .708 0l3-3a.5.5 0 0 0-.708-.708L8.5 10.293V1.5a.5.5 0 0 0-1 0v8.793L5.354 8.146a.5.5 0 1 0-.708.708l3 3z"/>
      </svg>
      Download PDF
    </a>
  );
}

// `query` is the active search term; matches inside the block are highlighted.
export function RuleContentBlock({ block, query = '' }: { block: RuleItem; query?: string }) {
  if (block.type === 'list') {
    const ListTag = block.ordered ? 'ol' : 'ul';
    return (
      <ListTag style={block.indent ? { listStyleType: 'disc', marginLeft: '1.5rem' } : undefined}>
        {block.items.map((item, i) => (
          <li key={i}>{renderInline(item, query)}</li>
        ))}
      </ListTag>
    );
  }

  if (block.type === 'text') {
    return <p>{renderInline(block.value, query)}</p>;
  }

  return (
    <table className="table table-bordered table-sm mt-2">
      <thead className="table-dark">
        <tr><th>Foul</th><th>Penalty</th></tr>
      </thead>
      <tbody>
        {block.rows.map(([foul, penalty], i) => (
          <tr key={i}><td>{renderInline(foul, query)}</td><td>{renderInline(penalty, query)}</td></tr>
        ))}
      </tbody>
    </table>
  );
}
