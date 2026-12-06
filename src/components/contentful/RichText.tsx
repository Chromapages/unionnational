"use client";

import {
  BLOCKS,
  type Document,
  type Inline,
  type Mark,
} from "@contentful/rich-text-types";
import { documentToReactComponents } from "@contentful/rich-text-react-renderer";
import Link from "next/link";

function renderInline(
  inline: Inline,
  children: React.ReactNode,
): React.ReactNode {
  switch (inline.nodeType) {
    case "hyperlink":
      return (
        <Link href={inline.data?.uri} passHref legacyBehavior>
          <a className="text-gold-400 underline decoration-gold-400/50 hover:decoration-gold-300">{children}</a>
        </Link>
      );
    default:
      return children;
  }
}

function renderBlock(
  block: Record<string, unknown>,
  children: React.ReactNode,
): React.ReactNode {
  switch (block.nodeType) {
    case BLOCKS.PARAGRAPH:
      return <p className="mb-4 leading-relaxed">{children}</p>;
    case BLOCKS.HEADING_1:
      return <h1 className="mb-4 text-2xl font-bold tracking-tight">{children}</h1>;
    case BLOCKS.HEADING_2:
      return <h2 className="mb-4 text-xl font-bold tracking-tight">{children}</h2>;
    case BLOCKS.HEADING_3:
      return <h3 className="mb-4 text-lg font-bold tracking-tight">{children}</h3>;
    case BLOCKS.HEADING_4:
      return <h4 className="mb-4 text-base font-bold tracking-tight">{children}</h4>;
    case BLOCKS.UL_LIST:
      return (
        <ul className="mb-4 list-disc list-inside space-y-2">{children}</ul>
      );
    case BLOCKS.OL_LIST:
      return (
        <ol className="mb-4 list-decimal list-inside space-y-2">{children}</ol>
      );
    case BLOCKS.LIST_ITEM:
      return <li className="mb-2">{children}</li>;
    case BLOCKS.QUOTE:
      return (
        <blockquote className="mb-4 border-l-4 border-gold-400 pl-4 italic text-slate-600">
          {children}
        </blockquote>
      );
    default:
      return <div>{children}</div>;
  }
}

function renderMark(
  mark: Mark,
  children: React.ReactNode,
): React.ReactNode {
  switch (mark.type) {
    case "bold":
      return <strong>{children}</strong>;
    case "italic":
      return <em>{children}</em>;
    case "underline":
      return <u>{children}</u>;
    case "code":
      return <code className="font-mono text-sm bg-slate-100 px-1 rounded">{children}</code>;
    default:
      return children;
  }
}

export function ContentfulRichText({ content }: { content: Document | null | undefined }): React.ReactNode {
  if (!content) return null;
  return documentToReactComponents(content, {
    renderBlock: renderBlock as any,
    renderMark: renderMark as any,
  } as any);
}

export function ContentfulAssetImage({ asset }: { asset: any | null | undefined }): React.ReactNode {
  if (!asset) return null;
  const fileObj = asset.fields?.file;
  if (!fileObj) return null;
  const key = Object.keys(fileObj)[0];
  const url = fileObj[key]?.url;
  const title = asset.fields?.title?.[key]?.value;
  const description = asset.fields?.description?.[key]?.value;
  if (!url) return null;
  return (
    <img
      src={url.startsWith("http") ? url : `https:${url}`}
      alt={title ?? description ?? "Image"}
      className="max-w-full h-auto rounded-lg"
    />
  );
}
