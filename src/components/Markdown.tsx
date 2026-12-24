import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

// Text organisers write. Raw HTML in it is never rendered, and unsafe link addresses are dropped.

type Node = { type: string; value?: string; children?: Node[] };

/** Keeps single line breaks as typed, so text written before Markdown looks as it did. */
function keepLineBreaks() {
  const walk = (node: Node) => {
    if (!node.children) return;
    node.children = node.children.flatMap((child) => {
      walk(child);
      if (child.type !== "text") return [child];
      return child.value!.split("\n").flatMap((value, i) => (i ? [{ type: "break" }, { type: "text", value }] : [{ type: "text", value }]));
    });
  };
  return walk;
}

const styles = [
  "space-y-3 break-words leading-relaxed text-ink/75",
  "[&_:is(h2,h3,h4)]:font-semibold [&_:is(h2,h3,h4)]:text-ink [&_h2]:pt-2 [&_h2]:text-2xl [&_h3]:pt-1 [&_h3]:text-xl [&_h4]:text-lg",
  "[&_ul]:list-disc [&_ol]:list-decimal [&_:is(ul,ol)]:space-y-1 [&_:is(ul,ol)]:pl-6 [&_.task-list-item]:list-none",
  "[&_a]:text-g-blue [&_a]:underline [&_strong]:font-semibold [&_strong]:text-ink",
  "[&_blockquote]:border-l-4 [&_blockquote]:border-ink/20 [&_blockquote]:pl-4",
  "[&_code]:rounded [&_code]:bg-ink/10 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-sm",
  "[&_pre]:overflow-x-auto [&_pre]:rounded-2xl [&_pre]:bg-ink/10 [&_pre]:p-4 [&_pre_code]:bg-transparent [&_pre_code]:p-0",
  "[&_table]:block [&_table]:overflow-x-auto [&_:is(th,td)]:border [&_:is(th,td)]:border-ink/15 [&_:is(th,td)]:px-3 [&_:is(th,td)]:py-1.5",
  "[&_img]:max-w-full [&_img]:rounded-2xl [&_hr]:border-ink/15",
].join(" ");

export default function Markdown({ text, className = "" }: { text: string; className?: string }) {
  return (
    <div className={`${styles} ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, keepLineBreaks]}
        components={{
          // The page's title is the only h1.
          h1: ({ children }) => <h2>{children}</h2>,
          h2: ({ children }) => <h3>{children}</h3>,
          h3: ({ children }) => <h4>{children}</h4>,
          // An unsafe address arrives empty: show its words without a link.
          a: ({ href, children }) =>
            !href ? (
              <>{children}</>
            ) : href.startsWith("http") ? (
              <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>
            ) : (
              <a href={href}>{children}</a>
            ),
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}
