import { extractFirstUrl } from "@/lib/utils/link-preview";

export class ComposerLinkPreviewController {
  private currentUrl: string | null = null;
  private previewEnabled: boolean = true;

  handleTextChange(newText: string): {
    urlChanged: boolean;
    detectedUrl: string | null;
    previewEnabled: boolean;
  } {
    const detectedUrl = extractFirstUrl(newText);
    const urlChanged = detectedUrl !== this.currentUrl;

    if (urlChanged) {
      this.currentUrl = detectedUrl;
      if (detectedUrl !== null) {
        this.previewEnabled = true;
      }
    }

    return {
      urlChanged,
      detectedUrl,
      previewEnabled: this.previewEnabled,
    };
  }

  dismissPreview(): void {
    this.previewEnabled = false;
  }

  reset(): void {
    this.currentUrl = null;
    this.previewEnabled = true;
  }

  getCurrentUrl(): string | null {
    return this.currentUrl;
  }

  isPreviewEnabled(): boolean {
    return this.previewEnabled;
  }

  getEffectivePreviewFlag(): boolean {
    if (!this.currentUrl) return false;
    return this.previewEnabled;
  }
}
