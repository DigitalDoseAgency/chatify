import { describe, it, expect } from "bun:test";
import { ComposerLinkPreviewController } from "@/components/inbox/composer-link-preview-controller";

describe("Composer Link Preview Controller", () => {
  it("should detect URL and enable preview when a valid URL is typed", () => {
    const controller = new ComposerLinkPreviewController();

    const state = controller.handleTextChange("Check this out: https://digitaldose.agency");
    expect(state.detectedUrl).toBe("https://digitaldose.agency");
    expect(state.previewEnabled).toBe(true);
    expect(state.urlChanged).toBe(true);
    expect(controller.getEffectivePreviewFlag()).toBe(true);
  });

  it("should keep preview disabled if agent dismisses it", () => {
    const controller = new ComposerLinkPreviewController();

    controller.handleTextChange("Here is our site https://example.com");
    expect(controller.isPreviewEnabled()).toBe(true);

    // Agent dismisses the preview chip
    controller.dismissPreview();
    expect(controller.isPreviewEnabled()).toBe(false);
    expect(controller.getEffectivePreviewFlag()).toBe(false);

    // Minor text changes without changing the URL keep preview dismissed
    const nextState = controller.handleTextChange("Here is our site https://example.com please check it");
    expect(nextState.urlChanged).toBe(false);
    expect(nextState.previewEnabled).toBe(false);
    expect(controller.getEffectivePreviewFlag()).toBe(false);
  });

  it("should re-enable preview when agent types a new URL", () => {
    const controller = new ComposerLinkPreviewController();

    controller.handleTextChange("Visit https://first.com");
    controller.dismissPreview();
    expect(controller.isPreviewEnabled()).toBe(false);

    // Agent replaces or pastes a new URL
    const nextState = controller.handleTextChange("Visit https://second.com instead");
    expect(nextState.urlChanged).toBe(true);
    expect(nextState.detectedUrl).toBe("https://second.com");
    expect(nextState.previewEnabled).toBe(true);
    expect(controller.getEffectivePreviewFlag()).toBe(true);
  });

  it("should return false for effective preview flag if no URL is present", () => {
    const controller = new ComposerLinkPreviewController();

    controller.handleTextChange("Just plain text with no link");
    expect(controller.getCurrentUrl()).toBeNull();
    expect(controller.getEffectivePreviewFlag()).toBe(false);
  });

  it("should reset state upon message dispatch", () => {
    const controller = new ComposerLinkPreviewController();

    controller.handleTextChange("Visit https://digitaldose.agency");
    controller.dismissPreview();
    expect(controller.getEffectivePreviewFlag()).toBe(false);

    controller.reset();
    expect(controller.getCurrentUrl()).toBeNull();
    expect(controller.isPreviewEnabled()).toBe(true);
  });
});
