"use client";

import dynamic from "next/dynamic";

const Loading = () => <div className="flex h-full items-center justify-center text-xs text-muted-strong">Loading editor…</div>;

/** Monaco touches window/document, so every editor is client-only and code-split. */
export const ContractEditor = dynamic(() => import("./contract-editor"), { ssr: false, loading: Loading });
export const CodeView = dynamic(() => import("./code-view"), { ssr: false, loading: Loading });
export const JsonInput = dynamic(() => import("./json-input"), { ssr: false, loading: Loading });
