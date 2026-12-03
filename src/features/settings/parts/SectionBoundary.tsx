/**
 * Keeps one broken settings card from taking the whole screen down: the rest of Settings (including backup and
 * reset, the learner's way out) keeps working. It wraps the whole section component, so a failure in the
 * section's own hooks or render is caught too, and the fallback keeps the card's header so the page stays whole.
 */
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { ErrorState } from '@/ui';
import type { SectionMeta } from '../logic/sections';
import { SettingsSection } from './SettingsCard';

interface Props {
  meta: SectionMeta;
  index?: number;
  children: ReactNode;
}

interface State {
  error: unknown;
}

export class SectionBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: unknown): State {
    return { error };
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    // Visible in the console for whoever debugs it; the learner sees the friendly card below.
    console.warn(`Settings: the ${this.props.meta.label} section failed`, error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <SettingsSection meta={this.props.meta} index={this.props.index}>
          <div className="py-4">
            <ErrorState
              compact
              title={`${this.props.meta.label} could not load`}
              message="The rest of your settings still work. Try this part again."
              error={this.state.error}
              onRetry={() => this.setState({ error: null })}
            />
          </div>
        </SettingsSection>
      );
    }
    return this.props.children;
  }
}
