"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";
import { StaticFallback } from "@/components/ui/StaticFallback";

interface Props {
  children: ReactNode;
  onError?: (error: Error) => void;
}

interface State {
  hasError: boolean;
  message: string;
}

/**
 * Catches WebGL / R3F creation errors so the page never renders blank silently.
 */
export class CanvasErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || "webgl-init-error",
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("[SORA CanvasErrorBoundary]", error, info.componentStack);
    this.props.onError?.(error);
  }

  render() {
    if (this.state.hasError) {
      return <StaticFallback reason={`canvas-error: ${this.state.message}`} />;
    }
    return this.props.children;
  }
}
