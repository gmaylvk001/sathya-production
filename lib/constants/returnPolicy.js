export const SATHYA_RETURN_SUPPORT = {
  phoneDisplay: "9894024985",
  phoneHref: "tel:9894024985",
  email: "crm@sathya.email",
  grievanceOfficer: "Mr. Francis Prabhu",
  contactHref: "/contact",
  contactLabel: "Contact Us",
  fullPolicyHref: "/cancellation-policy",
  fullPolicyLabel: "View Full Cancellation & Return Policy",
};

export const DEFAULT_RETURN_POLICY = {
  heading: "Cancellation, Return & Refund Policy",
  subheading:
    "Simple terms for order cancellations, hassle-free returns, and prompt refunds for products purchased online or at Sathya stores.",
  sections: [
    {
      id: "return-refund",
      title: "Return & Refund Policy",
      points: [
        [
          {
            text: "There could be certain circumstances beyond our control where you could receive a damaged product or a product that is not the same as per the visualization on the website. Sathya Agencies Limited has always tried their best to help you with a replacement or refund.",
          },
        ],
        [
          { text: "The products sold by Sathya Agencies Limited can be returned or exchanged within " },
          { text: "30 days", strong: true },
          { text: " from the date of your in-store purchase or " },
          { text: "30 days", strong: true },
          { text: " from the date your online order is delivered." },
        ],
      ],
    },
    {
      id: "cancellation",
      title: "Terms & Conditions for Cancellation",
      points: [
        [
          {
            text: "Cancellations will be taken into consideration at any time before the delivery of product. If you cancel your order before it has been shipped, we will refund the entire amount.",
          },
        ],
        [
          { text: "Cancellation will not be accepted for orders placed under the " },
          { text: "Same Day Delivery", strong: true },
          { text: " category." },
        ],
        [
          {
            text: "If your product has shipped but has not yet been delivered, contact Customer Support and inform them of the same. If you have received the product, it will only be eligible for replacement in cases where there are defects found with the product.",
          },
        ],
        [
          { text: "When the product is delivered by courier and the customer does not accept the package, the " },
          { text: "2-way shipment charge", strong: true },
          { text: " will be collected from the customer." },
        ],
      ],
    },
    {
      id: "support-grievance",
      title: "Customer Support & Grievance Officer",
      points: [
        [
          { text: "Grievance Officer: " },
          { text: SATHYA_RETURN_SUPPORT.grievanceOfficer, strong: true },
          { text: " — Email: " },
          { text: SATHYA_RETURN_SUPPORT.email, href: `mailto:${SATHYA_RETURN_SUPPORT.email}` },
          { text: " — Phone: " },
          { text: SATHYA_RETURN_SUPPORT.phoneDisplay, href: SATHYA_RETURN_SUPPORT.phoneHref, strong: true },
        ],
      ],
    },
  ],
  support: SATHYA_RETURN_SUPPORT,
};

/**
 * Resolves PDP return policy with product-level override priority:
 * 1) Non-empty `product.returnPolicy`
 * 2) Storewide default `DEFAULT_RETURN_POLICY`
 */
export function resolveProductReturnPolicy(product) {
  const customPolicy =
    typeof product?.returnPolicy === "string" ? product.returnPolicy.trim() : "";

  if (customPolicy) {
    return {
      isCustom: true,
      customPolicy,
      defaultPolicy: DEFAULT_RETURN_POLICY,
    };
  }

  return {
    isCustom: false,
    customPolicy: "",
    defaultPolicy: DEFAULT_RETURN_POLICY,
  };
}
