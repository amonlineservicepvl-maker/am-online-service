import {
  AdvancedMarker,
  APIProvider,
  APILoadingStatus,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { ExternalLink, MapPin, Navigation, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { BUSINESS_INFO } from '../data/businessData';

const RAW_MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
const MAPS_API_KEY = RAW_MAPS_KEY?.trim() || undefined;

interface ResolvedPlace {
  location: { lat: number; lng: number };
  displayName: string;
  formattedAddress: string;
}

function MapFallbackCard({
  reason,
  onRetry,
}: {
  reason?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex h-full min-h-[340px] w-full flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-100 p-6 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full border border-slate-200 bg-white text-blue-900">
        <MapPin className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="font-display mt-4 text-lg font-semibold text-slate-900">
        {BUSINESS_INFO.name}
      </h3>
      <p className="mt-1 text-sm text-slate-600">{BUSINESS_INFO.location}</p>
      {reason && <p className="mt-2 max-w-sm text-xs text-slate-500">{reason}</p>}
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        <a
          href={BUSINESS_INFO.mapsDirectionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
        >
          <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Get Directions on Google Maps</span>
        </a>
        <a
          href={BUSINESS_INFO.mapsSearchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
        >
          <span>Open Map</span>
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry Map</span>
          </button>
        )}
      </div>
    </div>
  );
}

function PunalvasalMapInner({ onRetry }: { onRetry: () => void }) {
  const placesLib = useMapsLibrary('places');
  const loadingStatus = useApiLoadingStatus();
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [infoOpen, setInfoOpen] = useState(true);
  const [resolvedPlace, setResolvedPlace] = useState<ResolvedPlace | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);

  useEffect(() => {
    if (loadingStatus === APILoadingStatus.AUTH_FAILURE) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
  }, [loadingStatus]);

  useEffect(() => {
    if (!placesLib) return;

    let cancelled = false;

    async function findLocation() {
      try {
        const { places } = await placesLib!.Place.searchByText({
          textQuery: 'Punalvasal, Thanjavur, Tamil Nadu, India',
          fields: ['location', 'displayName', 'formattedAddress'],
          maxResultCount: 1,
        });

        if (cancelled) return;

        const match = places?.[0];
        if (match?.location) {
          setResolvedPlace({
            location: {
              lat: match.location.lat(),
              lng: match.location.lng(),
            },
            displayName: match.displayName ?? 'Punalvasal',
            formattedAddress:
              match.formattedAddress ?? 'Punalvasal, Thanjavur, Tamil Nadu, India',
          });
        } else {
          setLookupError('Unable to resolve map location right now.');
        }
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        if (
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('OVER_QUERY_LIMIT') ||
          msg.includes('429')
        ) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setLookupError('Interactive map view is temporarily unavailable.');
      }
    }

    void findLocation();

    return () => {
      cancelled = true;
    };
  }, [placesLib]);

  if (
    loadingStatus === APILoadingStatus.AUTH_FAILURE ||
    loadingStatus === APILoadingStatus.FAILED ||
    lookupError
  ) {
    return (
      <MapFallbackCard
        reason={
          lookupError ??
          'Interactive map could not be loaded in this browser session. Open Google Maps directly below.'
        }
        onRetry={onRetry}
      />
    );
  }

  if (!resolvedPlace) {
    return (
      <div
        aria-busy="true"
        className="flex h-full min-h-[340px] w-full items-center justify-center rounded-xl border border-slate-200 bg-slate-100 p-6 text-sm text-slate-500"
      >
        Loading Punalvasal, Thanjavur map...
      </div>
    );
  }

  return (
    <div className="relative h-full min-h-[340px] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
      <GoogleMap
        defaultCenter={resolvedPlace.location}
        defaultZoom={14}
        mapId="DEMO_MAP_ID"
        gestureHandling="cooperative"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%', minHeight: '340px' }}
      >
        <AdvancedMarker
          ref={markerRef}
          position={resolvedPlace.location}
          onClick={() => setInfoOpen((prev) => !prev)}
          title={BUSINESS_INFO.name}
        >
          <Pin background="#1E3A8A" borderColor="#172554" glyphColor="#FFFFFF" />
        </AdvancedMarker>

        {infoOpen && marker && (
          <InfoWindow
            anchor={marker}
            maxWidth={260}
            onCloseClick={() => setInfoOpen(false)}
          >
            <div className="p-1 text-slate-900">
              <p className="font-display text-sm font-bold text-slate-900">
                {BUSINESS_INFO.name}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {resolvedPlace.formattedAddress}
              </p>
              <a
                href={BUSINESS_INFO.mapsDirectionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-blue-800 hover:underline"
              >
                <span>Get Directions</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>
    </div>
  );
}

export function LocationMap() {
  const [scriptLoadFailed, setScriptLoadFailed] = useState(false);
  const [attemptKey, setAttemptKey] = useState(0);

  const handleApiError = useCallback((error: unknown) => {
    setScriptLoadFailed(true);
    const msg = error instanceof Error ? error.message : String(error);
    if (
      msg.includes('RESOURCE_EXHAUSTED') ||
      msg.includes('OVER_QUERY_LIMIT') ||
      msg.includes('429')
    ) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
  }, []);

  const handleRetry = useCallback(() => {
    setScriptLoadFailed(false);
    setAttemptKey((prev) => prev + 1);
  }, []);

  if (!MAPS_API_KEY) {
    return <MapFallbackCard />;
  }

  if (scriptLoadFailed) {
    return (
      <MapFallbackCard
        reason="Interactive map script could not load in this browser session. You can still view directions directly in Google Maps."
        onRetry={handleRetry}
      />
    );
  }

  return (
    <APIProvider
      key={attemptKey}
      apiKey={MAPS_API_KEY}
      libraries={['places', 'marker']}
      language="en"
      region="IN"
      onError={handleApiError}
    >
      <PunalvasalMapInner onRetry={handleRetry} />
    </APIProvider>
  );
}
