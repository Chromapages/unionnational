"use client";

import React, { Component, ErrorInfo, ReactNode } from "react";
import { AlertTriangle, RefreshCcw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Alert, AlertDescription } from "@/components/ui/Alert";

interface Props {
    children: ReactNode;
    fallback?: ReactNode;
    name?: string;
}

interface State {
    hasError: boolean;
}

class ErrorBoundary extends Component<Props, State> {
    public state: State = {
        hasError: false,
    };

    public static getDerivedStateFromError(_: Error): State {
        return { hasError: true };
    }

    public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
        console.error(`ErrorBoundary caught an error in [${this.props.name || "Unknown Component"}]:`, error, errorInfo);
    }

    private handleReset = () => {
        this.setState({ hasError: false });
    };

    public render() {
        if (this.state.hasError) {
            if (this.props.fallback) {
                return this.props.fallback;
            }

            return (
                <Alert variant="destructive" role={undefined} className="min-h-[200px] content-center gap-y-4 p-6 text-center">
                    <AlertDescription role="alert" className="space-y-1">
                        <AlertTriangle className="mx-auto mb-2 size-6" aria-hidden="true" />
                        <h3 className="font-semibold">Something went wrong here</h3>
                        <p>We encountered an issue displaying this section.</p>
                    </AlertDescription>
                    <Button unstyled type="submit"
                        onClick={this.handleReset}
                        className="col-start-2 flex min-h-11 items-center gap-2 justify-self-center rounded-lg bg-brand-700 px-4 py-2 text-sm text-white transition-colors hover:bg-brand-600"
                    >
                        <RefreshCcw className="w-4 h-4" />
                        Try again
                    </Button>
                </Alert>
            );
        }

        return this.props.children;
    }
}

export default ErrorBoundary;
