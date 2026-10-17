/**
 * Pure builders for Meta WhatsApp Interactive Messages (SPM, MPM, Catalog Storefront).
 * Completely client and server safe (zero Node.js runtime dependencies).
 */

/**
 * Builds a Single-Product Message (SPM) interactive object according to Meta Graph API v26.0
 */
export function buildSingleProductMessage(
  catalogId: string,
  productRetailerId: string,
  bodyText: string,
  footerText?: string
): Record<string, unknown> {
  return {
    type: "product",
    body: { text: bodyText },
    ...(footerText ? { footer: { text: footerText } } : {}),
    action: {
      catalog_id: catalogId,
      product_retailer_id: productRetailerId,
    },
  };
}

/**
 * Builds a Multi-Product Message (MPM) interactive object with sections (up to 30 products)
 */
export function buildMultiProductMessage(
  catalogId: string,
  headerText: string,
  bodyText: string,
  sections: Array<{
    title: string;
    product_items: Array<{ product_retailer_id: string }>;
  }>,
  footerText?: string
): Record<string, unknown> {
  return {
    type: "product_list",
    header: { type: "text", text: headerText },
    body: { text: bodyText },
    ...(footerText ? { footer: { text: footerText } } : {}),
    action: {
      catalog_id: catalogId,
      sections,
    },
  };
}

/**
 * Builds a Catalog Message (Storefront) interactive object
 */
export function buildCatalogMessage(
  bodyText: string,
  footerText?: string,
  thumbnailProductRetailerId?: string
): Record<string, unknown> {
  return {
    type: "catalog_message",
    body: { text: bodyText },
    ...(footerText ? { footer: { text: footerText } } : {}),
    action: {
      name: "catalog_message",
      ...(thumbnailProductRetailerId
        ? {
            parameters: {
              thumbnail_product_retailer_id: thumbnailProductRetailerId,
            },
          }
        : {}),
    },
  };
}
