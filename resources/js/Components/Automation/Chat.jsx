// Components/Chat/ChatMarkdown.jsx
//
// Renders the assistant's answer as markdown. Links with our own schemes
// (device:<id>, entity:<id>, automation:current, user:<id>) become small chips
// that call onOpenRef({ type, id }); anything else is an ordinary link.
//
// The backend already removed links to things that do not exist, so every ref
// that reaches this component points at something real.

import Markdown from "react-markdown";

const REF_SCHEMES = /^(device|entity|automation|user):(.+)$/;

// Parse "device:abc" -> { type: "device", id: "abc" } (or null).
export function parseRef(href) {
    const m = REF_SCHEMES.exec(href || "");
    return m ? { type: m[1], id: m[2] } : null;
}

// react-markdown drops links with unknown schemes unless told otherwise.
// Keep ours and the usual safe ones; everything else becomes "".
function urlTransform(url) {
    if (REF_SCHEMES.test(url)) return url;
    return /^(https?:|mailto:)/i.test(url) ? url : "";
}

export default function ChatMarkdown({ children, onOpenRef }) {
    const components = {
        a: ({ href, children: label }) => {
            const ref = parseRef(href);

            if (!ref) {
                return (
                    <a href={href} target="_blank" rel="noreferrer" className="underline">
                        {label}
                    </a>
                );
            }

            return (
                <button
                    type="button"
                    className="rounded-md bg-gray-200 px-1.5 text-start underline hover:bg-gray-300"
                    onClick={() => onOpenRef?.(ref)}
                >
                    {label}
                </button>
            );
        },
        p: props => <p className="mb-2 last:mb-0" {...props} />,
        ul: props => <ul className="mb-2 list-disc pl-5" {...props} />,
        ol: props => <ol className="mb-2 list-decimal pl-5" {...props} />
    };

    return (
        <Markdown urlTransform={urlTransform} components={components}>
            {children}
        </Markdown>
    );
}