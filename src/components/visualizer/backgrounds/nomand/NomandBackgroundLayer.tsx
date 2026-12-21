import React, { useEffect, useRef, useState } from 'react';
import type { PaperShaderElement } from '@paper-design/shaders';
import {
    FlutedGlass,
    HalftoneDots,
    ImageDithering,
    LensDistortion,
    PaperTexture,
} from '@paper-design/shaders-react';
import { DEFAULT_NOMAND_BACKGROUND_TUNING, type MonetBackgroundImage, type NomandBackgroundTuning, type Theme } from '../../../../types';
import {
    extractAssetIdFromCoverUrl,
    getCachedLocalCoverObjectUrl,
    resolveLocalCoverObjectUrl,
} from '../../../../services/localCoverRuntime';
import { AMBIENT_BACKGROUND_DPR_SCALE, AMBIENT_BACKGROUND_MAX_DIMENSION_PX } from '../../../../utils/mobileVisualizerBudget';
import {
    getLensDistortionOverscan,
    getPaperTextureOverscan,
    NOMAND_LENS_SHAPE,
    NOMAND_PAPER_TEXTURE_SHAPE,
    resolveDaylightInversion,
    resolveHalftoneInversion,
} from './nomandShaderAdjustments';
import { useFirstFrameDrawn } from '../../styleTransition/firstFrame';
import { PAPER_SHADER_CONTEXT_ATTRIBUTES } from '../../../../utils/paperShaderContext';

// src/components/visualizer/backgrounds/nomand/NomandBackgroundLayer.tsx
// Renders the selected Paper image shader with the current theme palette at a reduced
// ambient resolution (0.30x DPR / max 384x384) with smooth bilinear GPU upscaling.

interface NomandBackgroundLayerProps {
    coverUrl?: string | null;
    monetBackgroundImage?: MonetBackgroundImage | null;
    tuning?: NomandBackgroundTuning;
    theme: Theme;
    isDaylight?: boolean;
    /** Accepted for the background contract the entries share; this layer draws the same either way. */
    paused?: boolean;
    staticMode?: boolean;
}

const NOMAND_MAX_SHADER_PIXELS = AMBIENT_BACKGROUND_MAX_DIMENSION_PX * AMBIENT_BACKGROUND_MAX_DIMENSION_PX;

/**
 * For a copy mounted for a new song (or type): says it is ready once its shader has loaded the image,
 * built itself and drawn a frame. The shader builds itself after the image has loaded and gives no
 * sign, so its element is looked at once a frame until it holds its mount, and one frame more.
 */
const useShaderDrawn = (shaderRef: React.RefObject<PaperShaderElement | null>, shader: string | null) => {
    const drawn = useFirstFrameDrawn();
    useEffect(() => {
        if (shader === null) {
            drawn();
            return undefined;
        }
        let frame = 0;
        const look = () => {
            frame = requestAnimationFrame(shaderRef.current?.paperShaderMount ? drawn : look);
        };
        look();
        return () => cancelAnimationFrame(frame);
    }, [shaderRef, shader, drawn]);
};

/** The image the shader draws: the cover, or the uploaded image where that comes first. */
export const resolveNomandSourceUrl = (
    coverUrl: string | null | undefined,
    monetBackgroundImage: MonetBackgroundImage | null | undefined,
    tuning: NomandBackgroundTuning,
) => (
    tuning.imageSource === 'uploaded-global'
        ? monetBackgroundImage?.url ?? coverUrl
        : coverUrl ?? monetBackgroundImage?.url
);

const NomandBackgroundLayer: React.FC<NomandBackgroundLayerProps> = ({
    coverUrl,
    monetBackgroundImage,
    tuning: tuningOverride,
    theme,
    isDaylight,
}) => {
    const tuning = { ...DEFAULT_NOMAND_BACKGROUND_TUNING, ...tuningOverride };
    const rawSourceUrl = resolveNomandSourceUrl(coverUrl, monetBackgroundImage, tuning);
    const [resolvedSourceUrl, setResolvedSourceUrl] = useState<string | null>(() => (
        rawSourceUrl ? (getCachedLocalCoverObjectUrl(rawSourceUrl) ?? rawSourceUrl) : null
    ));
    const [coverExtractTick, setCoverExtractTick] = useState(0);
    const shaderRef = useRef<PaperShaderElement | null>(null);

    useEffect(() => {
        if (typeof window === 'undefined' || !rawSourceUrl) return undefined;
        const targetAssetId = extractAssetIdFromCoverUrl(rawSourceUrl);
        if (!targetAssetId) return undefined;
        const onExtracted = (event: Event) => {
            const detail = (event as CustomEvent<{ assetId?: string }>).detail;
            if (!detail?.assetId || detail.assetId === targetAssetId) {
                setCoverExtractTick(t => t + 1);
            }
        };
        window.addEventListener('folia:local-cover-extracted', onExtracted);
        return () => window.removeEventListener('folia:local-cover-extracted', onExtracted);
    }, [rawSourceUrl]);

    useEffect(() => {
        if (!rawSourceUrl) {
            setResolvedSourceUrl(null);
            return undefined;
        }
        const cached = getCachedLocalCoverObjectUrl(rawSourceUrl);
        if (cached) {
            setResolvedSourceUrl(cached);
            return undefined;
        }
        setResolvedSourceUrl(rawSourceUrl);
        if (!extractAssetIdFromCoverUrl(rawSourceUrl)) {
            return undefined;
        }
        let cancelled = false;
        void resolveLocalCoverObjectUrl(rawSourceUrl).then((blobUrl) => {
            if (!cancelled && blobUrl) {
                setResolvedSourceUrl(blobUrl);
            }
        });
        return () => {
            cancelled = true;
        };
    }, [rawSourceUrl, coverExtractTick]);

    const sourceUrl = resolvedSourceUrl || rawSourceUrl;
    useShaderDrawn(shaderRef, sourceUrl ? `${sourceUrl}:${tuning.effect}` : null);

    if (!sourceUrl) {
        return (
            <div
                className="absolute inset-0 z-0"
                style={{ backgroundColor: theme.backgroundColor }}
            />
        );
    }

    // Keeps each Paper shader's fixed design choices local while exposing the selected variant's tuning.
    const renderShader = () => {
        const commonProps = {
            width: '100%' as const,
            height: '100%' as const,
            ref: shaderRef,
            image: sourceUrl,
            fit: 'cover' as const,
            minPixelRatio: AMBIENT_BACKGROUND_DPR_SCALE,
            maxPixelCount: NOMAND_MAX_SHADER_PIXELS,
            webGlContextAttributes: PAPER_SHADER_CONTEXT_ATTRIBUTES,
            style: {
                width: '100%',
                height: '100%',
                imageRendering: 'auto' as const,
                transform: 'translate3d(0, 0, 0)',
                backfaceVisibility: 'hidden' as const,
            },
        };

        switch (tuning.effect) {
            case 'fluted-glass':
                return (
                    <FlutedGlass
                        key={`${sourceUrl}:fluted-glass`}
                        {...commonProps}
                        colorBack={theme.backgroundColor}
                        colorShadow={theme.secondaryColor}
                        colorHighlight={theme.primaryColor}
                        shadows={0.25}
                        size={tuning.flutedGlassSize}
                        distortion={tuning.flutedGlassDistortion}
                        blur={tuning.flutedGlassBlur}
                        shape="lines"
                        distortionShape="prism"
                        highlights={0.1}
                        edges={0.25}
                    />
                );
            case 'paper-texture':
                return (
                    <PaperTexture
                        key={`${sourceUrl}:paper-texture`}
                        {...commonProps}
                        {...NOMAND_PAPER_TEXTURE_SHAPE}
                        colorFront={theme.accentColor}
                        colorBack={theme.backgroundColor}
                        contrast={tuning.paperTextureContrast}
                        roughness={tuning.paperTextureRoughness}
                        fiber={tuning.paperTextureFiber}
                        scale={getPaperTextureOverscan(tuning.paperTextureRoughness, tuning.paperTextureFiber)}
                    />
                );
            case 'halftone-dots':
                return (
                    <HalftoneDots
                        key={`${sourceUrl}:halftone-dots`}
                        {...commonProps}
                        colorBack={theme.backgroundColor}
                        colorFront={theme.accentColor}
                        size={tuning.halftoneDotsSize}
                        radius={tuning.halftoneDotsRadius}
                        contrast={tuning.halftoneDotsContrast}
                        originalColors={tuning.halftoneDotsOriginalColors}
                        inverted={resolveHalftoneInversion(
                            tuning.halftoneDotsInverted,
                            tuning.halftoneDotsOriginalColors,
                            isDaylight,
                        )}
                        grid="hex"
                        type="gooey"
                        grainMixer={0.12}
                        grainOverlay={0.06}
                        grainSize={0.5}
                    />
                );
            case 'lens-distortion':
                return (
                    <LensDistortion
                        key={`${sourceUrl}:lens-distortion`}
                        {...commonProps}
                        {...NOMAND_LENS_SHAPE}
                        spread={tuning.lensDistortionSpread}
                        dispersion={tuning.lensDistortionDispersion}
                        lensBulge={tuning.lensDistortionBulge}
                        scale={getLensDistortionOverscan(tuning.lensDistortionBulge, tuning.lensDistortionSpread)}
                    />
                );
            default:
                return (
                    <ImageDithering
                        key={`${sourceUrl}:dithering`}
                        {...commonProps}
                        colorBack={theme.backgroundColor}
                        colorFront={theme.accentColor}
                        colorHighlight={theme.primaryColor}
                        originalColors={tuning.originalColors}
                        inverted={resolveDaylightInversion(tuning.inverted, tuning.originalColors, isDaylight)}
                        type={tuning.ditheringType}
                        size={tuning.size}
                        colorSteps={tuning.colorSteps}
                    />
                );
        }
    };

    return (
        <div
            className="absolute inset-0 z-0 overflow-hidden"
            style={{
                backgroundColor: theme.backgroundColor,
                pointerEvents: 'none',
                contain: 'layout paint style',
                transform: 'translate3d(0, 0, 0)',
                backfaceVisibility: 'hidden',
            }}
        >
            {renderShader()}
            {tuning.overlayEnabled && tuning.overlayOpacity > 0 && (
                <div
                    className="absolute inset-0"
                    style={{
                        backgroundColor: theme.backgroundColor,
                        opacity: tuning.overlayOpacity,
                    }}
                />
            )}
        </div>
    );
};

export default React.memo(NomandBackgroundLayer);
