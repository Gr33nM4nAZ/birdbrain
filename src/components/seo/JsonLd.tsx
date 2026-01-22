interface JsonLdProps {
  data: Record<string, any>;
}

export function JsonLd({ data }: JsonLdProps) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}

// Organization + WebSite schema for landing page
export function OrganizationJsonLd() {
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": "https://birdbrain.site/#organization",
        "name": "BirdBrain",
        "url": "https://birdbrain.site",
        "logo": "https://birdbrain.site/birdbrain-logo.png",
        "description": "Comprehensive poultry farm management platform and knowledge base.",
        "sameAs": []
      },
      {
        "@type": "WebSite",
        "@id": "https://birdbrain.site/#website",
        "url": "https://birdbrain.site",
        "name": "BirdBrain",
        "publisher": { "@id": "https://birdbrain.site/#organization" },
        "potentialAction": {
          "@type": "SearchAction",
          "target": {
            "@type": "EntryPoint",
            "urlTemplate": "https://birdbrain.site/encyclopedia?q={search_term_string}"
          },
          "query-input": "required name=search_term_string"
        }
      }
    ]
  };

  return <JsonLd data={data} />;
}

// CollectionPage schema for directories (encyclopedia, tips)
export function CollectionPageJsonLd({ 
  name, 
  description, 
  url 
}: { 
  name: string; 
  description: string; 
  url: string;
}) {
  const data = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "name": name,
    "description": description,
    "url": url,
    "isPartOf": {
      "@type": "WebSite",
      "@id": "https://birdbrain.site/#website"
    }
  };

  return <JsonLd data={data} />;
}

// Article schema for tips/blog posts
export function ArticleJsonLd({
  title,
  description,
  url,
  imageUrl,
  datePublished,
  dateModified,
}: {
  title: string;
  description: string;
  url: string;
  imageUrl?: string | null;
  datePublished: string;
  dateModified?: string;
}) {
  const data = {
    "@context": "https://schema.org",
    "@type": "Article",
    "headline": title,
    "description": description,
    "url": url,
    "image": imageUrl || "https://birdbrain.site/birdbrain-logo.png",
    "datePublished": datePublished,
    "dateModified": dateModified || datePublished,
    "author": {
      "@type": "Organization",
      "@id": "https://birdbrain.site/#organization"
    },
    "publisher": {
      "@type": "Organization",
      "@id": "https://birdbrain.site/#organization"
    },
    "isPartOf": {
      "@type": "WebSite",
      "@id": "https://birdbrain.site/#website"
    }
  };

  return <JsonLd data={data} />;
}
