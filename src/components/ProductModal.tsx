'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useCart } from '@/context/CartContext';
import { ProductVariation } from '@/types';
import {
  X,
  Check,
  Clock,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  RotateCcw,
  Camera,
  Tag,
  Share2
} from 'lucide-react';
import { calculateUnitPrice, getSortedQuantityDiscounts, getNextDiscountTier, getVariationBasePrice } from '@/lib/pricing';
import { getVariationsForCategory } from '@/lib/search';
import styles from './ProductModal.module.css';

interface ProductModalProps {
  categoryNameMap?: Map<string, string>;
}

export function ProductModal({ categoryNameMap }: ProductModalProps = {}) {
  const {
    isCustomizingModalOpen,
    closeCustomizationModal,
    selectedProductForCustomization: product,
    selectedVariationIdForCustomization,
    selectedCategoryForCustomization,
    addToCart,
  } = useCart();

  const [quantity, setQuantity] = useState(1);
  const [childName, setChildName] = useState('');
  const [ribbonColor, setRibbonColor] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedImage, setSelectedImage] = useState<string>('');
  const [loadedMainImageSrc, setLoadedMainImageSrc] = useState<string | null>(null);
  const mainImgRef = useRef<HTMLImageElement>(null);
  const [selectedVariation, setSelectedVariation] = useState<ProductVariation | null>(null);
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, string>>({});
  const [missingFields, setMissingFields] = useState<Record<string, boolean>>({});
  const [linkCopied, setLinkCopied] = useState(false);
  const fieldRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const wasModalOpenRef = useRef(false);

  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const imageContainerRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef<{ dist: number; scale: number; x: number; y: number; posX: number; posY: number } | null>(null);
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef<{ x: number; y: number; posX: number; posY: number }>({ x: 0, y: 0, posX: 0, posY: 0 });

  useEffect(() => {
    if (product) {
      setQuantity(product.minQuantity || 1);
      setChildName('');
      const defaultRibbon = product.customizationSettings?.ribbonColors?.[0] || product.availableRibbonColors?.[0] || '';
      setRibbonColor(defaultRibbon);
      setNotes('');
      setCustomFieldValues({});
      setMissingFields({});
      const scopedVariations = getVariationsForCategory(
        product,
        selectedCategoryForCustomization,
        categoryNameMap
      );
      const initialVariation =
        (selectedVariationIdForCustomization &&
          scopedVariations.find((v) => v.id === selectedVariationIdForCustomization)) ||
        scopedVariations[0] ||
        null;
      setSelectedVariation(initialVariation);
      const initialImg = initialVariation?.images?.[0] || initialVariation?.image || product.image;
      setSelectedImage(initialImg);
      setScale(1);
      setPosition({ x: 0, y: 0 });
    }
  }, [product, selectedVariationIdForCustomization, selectedCategoryForCustomization, categoryNameMap]);

  useEffect(() => {
    setScale(1);
    setPosition({ x: 0, y: 0 });
  }, [selectedImage]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (isCustomizingModalOpen && product) {
      wasModalOpenRef.current = true;
      const targetPath = `/produto/${encodeURIComponent(product.id)}${
        selectedVariation?.name ? `?modelo=${encodeURIComponent(selectedVariation.name)}` : ''
      }`;
      window.history.replaceState(null, '', targetPath);
    } else if (wasModalOpenRef.current) {
      wasModalOpenRef.current = false;
      window.history.replaceState(null, '', '/');
    }
  }, [isCustomizingModalOpen, product, selectedVariation]);

  const handleShareProduct = async () => {
    if (!product || typeof window === 'undefined') return;
    const shareUrl = `${window.location.origin}/produto/${encodeURIComponent(product.id)}${
      selectedVariation?.name ? `?modelo=${encodeURIComponent(selectedVariation.name)}` : ''
    }`;

    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (isMobile && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${product.name} | Wê Lembrancinhas`,
          text: `Olha essa lembrancinha linda: ${product.name}`,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = shareUrl;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setLinkCopied(true);
    setTimeout(() => setLinkCopied(false), 2500);
  };

  useEffect(() => {
    const container = imageContainerRef.current;
    if (!container || !isCustomizingModalOpen) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const zoomStep = 0.25;
      setScale((prevScale) => {
        const nextScale = e.deltaY < 0
          ? Math.min(3.5, prevScale + zoomStep)
          : Math.max(1, prevScale - zoomStep);
        if (nextScale === 1) {
          setPosition({ x: 0, y: 0 });
        }
        return Number(nextScale.toFixed(2));
      });
    };

    container.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      container.removeEventListener('wheel', handleWheel);
    };
  }, [isCustomizingModalOpen]);

  const activeMainImage = selectedImage || product?.image || '';
  const isMainImageLoaded = Boolean(activeMainImage && loadedMainImageSrc === activeMainImage);

  useEffect(() => {
    const img = mainImgRef.current;
    if (activeMainImage && img && img.complete && img.naturalWidth > 0) {
      setLoadedMainImageSrc(activeMainImage);
    }
  }, [activeMainImage]);

  if (!isCustomizingModalOpen || !product) {
    return null;
  }

  const visibleVariations = getVariationsForCategory(
    product,
    selectedCategoryForCustomization,
    categoryNameMap
  );
  const hasVariations = visibleVariations.length > 1;
  const baseVariationPrice = getVariationBasePrice(product, selectedVariation);
  const currentQuantity = quantity || product.minQuantity || 1;
  const currentPrice = calculateUnitPrice(product, currentQuantity, baseVariationPrice);
  const subtotal = currentPrice * currentQuantity;
  const sortedDiscounts = getSortedQuantityDiscounts(product);
  const nextDiscount = getNextDiscountTier(product, currentQuantity, baseVariationPrice);

  const imagesList = (selectedVariation?.images && selectedVariation.images.length > 0)
    ? selectedVariation.images
    : selectedVariation?.image
      ? (product.images && product.images.includes(selectedVariation.image) ? product.images : [selectedVariation.image])
      : (product.images && product.images.length > 0 ? product.images : [product.image]);
  const currentImageIndex = imagesList.indexOf(selectedImage || product.image);
  const validIndex = currentImageIndex >= 0 ? currentImageIndex : 0;

  const handlePrevImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    const newIndex = validIndex <= 0 ? imagesList.length - 1 : validIndex - 1;
    const targetImage = imagesList[newIndex];
    setSelectedImage(targetImage);
    setScale(1);
    setPosition({ x: 0, y: 0 });
  };

  const handleNextImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    const newIndex = validIndex >= imagesList.length - 1 ? 0 : validIndex + 1;
    const targetImage = imagesList[newIndex];
    setSelectedImage(targetImage);
    setScale(1);
    setPosition({ x: 0, y: 0 });
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      touchStartRef.current = {
        dist,
        scale,
        x: 0,
        y: 0,
        posX: position.x,
        posY: position.y,
      };
    } else if (e.touches.length === 1 && scale > 1) {
      touchStartRef.current = {
        dist: 0,
        scale,
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
        posX: position.x,
        posY: position.y,
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchStartRef.current) return;

    if (e.touches.length === 2) {
      if (e.cancelable) e.preventDefault();
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const ratio = dist / touchStartRef.current.dist;
      const nextScale = Math.min(3.5, Math.max(1, touchStartRef.current.scale * ratio));
      setScale(Number(nextScale.toFixed(2)));
      if (nextScale === 1) setPosition({ x: 0, y: 0 });
    } else if (e.touches.length === 1 && scale > 1) {
      if (e.cancelable) e.preventDefault();
      const dx = e.touches[0].clientX - touchStartRef.current.x;
      const dy = e.touches[0].clientY - touchStartRef.current.y;
      setPosition({
        x: touchStartRef.current.posX + dx,
        y: touchStartRef.current.posY + dy,
      });
    }
  };

  const handleTouchEnd = () => {
    touchStartRef.current = null;
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (scale > 1) {
      isDraggingRef.current = true;
      dragStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        posX: position.x,
        posY: position.y,
      };
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDraggingRef.current && scale > 1) {
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      setPosition({
        x: dragStartRef.current.posX + dx,
        y: dragStartRef.current.posY + dy,
      });
    }
  };

  const handleMouseUp = () => {
    isDraggingRef.current = false;
  };

  const handleDoubleClick = () => {
    if (scale > 1) {
      setScale(1);
      setPosition({ x: 0, y: 0 });
    } else {
      setScale(2.2);
    }
  };

  const clearFieldError = (key: string) => {
    setMissingFields((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const renderRequiredPing = (key: string) => {
    if (!missingFields[key]) return null;
    return (
      <div className={styles.requiredPingBadge} role="alert">
        <span className={styles.pingDotWrap}>
          <span className={styles.pingDotRing} />
          <span className={styles.pingDotCore} />
        </span>
        <span>Informação obrigatória</span>
      </div>
    );
  };

  const isFieldApplicable = (targetVariations?: string[], currentVariation?: ProductVariation | null): boolean => {
    if (!targetVariations || targetVariations.length === 0) return true;
    if (visibleVariations.length === 0) return true;
    if (!currentVariation) return false;
    return targetVariations.includes(currentVariation.id) || targetVariations.includes(currentVariation.name);
  };

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();

    const errors: Record<string, boolean> = {};
    let firstMissingKey: string | null = null;

    const markMissing = (key: string) => {
      errors[key] = true;
      if (!firstMissingKey) {
        firstMissingKey = key;
      }
    };

    const isChildNameActive =
      product.customizationSettings?.allowChildName !== false &&
      isFieldApplicable(product.customizationSettings?.childNameTargetVariations, selectedVariation);

    if (
      isChildNameActive &&
      product.customizationSettings?.childNameRequired !== false &&
      !childName.trim()
    ) {
      markMissing('childName');
    }

    const ribbonList =
      product.customizationSettings?.ribbonColors && product.customizationSettings.ribbonColors.length > 0
        ? product.customizationSettings.ribbonColors
        : product.availableRibbonColors;
    const shouldShowRibbon =
      product.customizationSettings?.allowRibbonColors ?? Boolean(ribbonList && ribbonList.length > 0);
    const isRibbonReq = Boolean(product.customizationSettings?.ribbonColorRequired);
    if (shouldShowRibbon && ribbonList && ribbonList.length > 0 && isRibbonReq && !ribbonColor.trim()) {
      markMissing('ribbonColor');
    }

    if (product.customizationSettings?.customFields) {
      for (const field of product.customizationSettings.customFields) {
        const isApplicable = isFieldApplicable(field.targetVariations, selectedVariation);
        if (isApplicable && field.required !== false) {
          const fieldKey = field.label && field.label.trim() ? field.label.trim() : field.id;
          const val = customFieldValues[fieldKey];
          if (!val || !val.trim()) {
            markMissing(`custom_${field.id}`);
          }
        }
      }
    }

    if (firstMissingKey) {
      setMissingFields(errors);
      const targetKey = firstMissingKey;
      requestAnimationFrame(() => {
        fieldRefs.current[targetKey]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      return;
    }

    const finalQuantity = Math.max(product.minQuantity || 1, quantity || 1);
    setQuantity(finalQuantity);

    // Monta respostas dos campos extras apenas para os campos aplicáveis ao modelo selecionado
    let filteredCustomFieldValues: Record<string, string> | undefined = undefined;
    if (Object.keys(customFieldValues).length > 0) {
      filteredCustomFieldValues = {};
      for (const [key, val] of Object.entries(customFieldValues)) {
        const fieldDef = product.customizationSettings?.customFields?.find(
          (f) => (f.label && f.label.trim() === key) || f.id === key
        );
        if (!fieldDef || isFieldApplicable(fieldDef.targetVariations, selectedVariation)) {
          if (val && val.trim()) {
            filteredCustomFieldValues[key] = val.trim();
          }
        }
      }
      if (Object.keys(filteredCustomFieldValues).length === 0) {
        filteredCustomFieldValues = undefined;
      }
    }

    addToCart(product, finalQuantity, {
      variation: selectedVariation ? selectedVariation.name : undefined,
      childName: isChildNameActive && childName.trim() ? childName.trim() : undefined,
      ribbonColor: ribbonColor || undefined,
      notes: notes.trim() || undefined,
      customFieldValues: filteredCustomFieldValues,
    });
  };

  return (
    <div className={styles.modalOverlay}>
      <div
        className={styles.modalCard}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.modalHeader}>
          <h3 className={styles.modalTitle}>
            Personalize seu Pedido
          </h3>
          <div className={styles.headerActions}>
            <button
              type="button"
              onClick={handleShareProduct}
              className={`${styles.shareButton} ${linkCopied ? styles.shareButtonCopied : ''}`}
              title="Copiar link direto deste produto para enviar"
              aria-label="Compartilhar link do produto"
            >
              {linkCopied ? <Check size={14} /> : <Share2 size={14} />}
              <span>{linkCopied ? 'Link copiado!' : 'Compartilhar'}</span>
            </button>
            <button
              onClick={closeCustomizationModal}
              className={styles.closeButton}
              aria-label="Fechar"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className={styles.modalBody}>
          <div className={styles.modalGrid}>

            <div className={styles.leftColumn}>
              <div className={styles.imageGalleryWrapper}>

                <div
                  ref={imageContainerRef}
                  className={styles.mainImageContainer}
                  onMouseDown={handleMouseDown}
                  onMouseMove={handleMouseMove}
                  onMouseUp={handleMouseUp}
                  onMouseLeave={handleMouseUp}
                  onTouchStart={handleTouchStart}
                  onTouchMove={handleTouchMove}
                  onTouchEnd={handleTouchEnd}
                  style={{
                    cursor: scale > 1 ? (isDraggingRef.current ? 'grabbing' : 'grab') : 'default'
                  }}
                >
                  {!isMainImageLoaded && <div className={styles.imageShimmer} aria-hidden="true" />}
                  <img
                    ref={mainImgRef}
                    src={activeMainImage}
                    alt={product.name}
                    className={`${styles.productMainImg} ${
                      isMainImageLoaded ? styles.productMainImgLoaded : styles.productMainImgLoading
                    }`}
                    onDoubleClick={handleDoubleClick}
                    onLoad={() => setLoadedMainImageSrc(activeMainImage)}
                    onError={() => setLoadedMainImageSrc(activeMainImage)}
                    style={{
                      cursor: scale > 1 ? (isDraggingRef.current ? 'grabbing' : 'grab') : 'zoom-in',
                      transform: `scale(${scale}) translate(${position.x / scale}px, ${position.y / scale}px)`,
                      transition: scale === 1 ? 'opacity 0.3s ease, transform 0.25s ease' : 'opacity 0.3s ease',
                    }}
                    draggable={false}
                  />

                  {imagesList.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={handlePrevImage}
                        onDoubleClick={(e) => e.stopPropagation()}
                        className={styles.navArrowLeft}
                        aria-label="Foto anterior"
                        title="Foto anterior"
                      >
                        <ChevronLeft size={22} />
                      </button>

                      <button
                        type="button"
                        onClick={handleNextImage}
                        onDoubleClick={(e) => e.stopPropagation()}
                        className={styles.navArrowRight}
                        aria-label="Próxima foto"
                        title="Próxima foto"
                      >
                        <ChevronRight size={22} />
                      </button>

                      <div className={styles.imageCounterBadge}>
                        <span>{validIndex + 1} / {imagesList.length}</span>
                      </div>
                    </>
                  )}

                  {scale > 1 ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setScale(1);
                        setPosition({ x: 0, y: 0 });
                      }}
                      className={styles.zoomResetButton}
                      title="Clique para voltar ao tamanho original"
                    >
                      <RotateCcw size={12} />
                      <span>{Math.round(scale * 100)}% • Redefinir</span>
                    </button>
                  ) : (
                    <div className={styles.zoomHintPill}>
                      <ZoomIn size={12} />
                      <span>Dê um zoom</span>
                    </div>
                  )}
                </div>

                {imagesList.length > 1 && (
                  <div className={styles.thumbnailsRow}>
                    {imagesList.map((img, idx) => {
                      const isCurrent = (selectedImage || product.image) === img;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setSelectedImage(img);
                            setScale(1);
                            setPosition({ x: 0, y: 0 });
                          }}
                          className={isCurrent ? styles.thumbnailButtonActive : styles.thumbnailButton}
                          title="Ver outra foto do produto"
                        >
                          <img src={img} alt="Foto adicional" loading="lazy" decoding="async" />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className={styles.productInfoBlock}>
                <h4 className={styles.productTitle}>
                  {product.name}
                </h4>

                <p className={styles.productDescription}>
                  {(selectedVariation?.description && selectedVariation.description.trim())
                    ? selectedVariation.description.trim()
                    : product.description}
                </p>

                <div className={styles.metaRow}>
                  <span className={styles.productPrice}>
                    {currentPrice.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} / {product.unit}
                  </span>
                  <span className={styles.productLeadTime}>
                    <Clock size={13} /> Produção: {product.leadTimeDays} dias úteis
                  </span>
                </div>

                <div className={styles.craftAlert}>
                  <AlertCircle size={16} className={styles.alertIcon} />
                  <span>
                    A Wê prepara cada detalhe exclusivamente para a sua comemoração.
                  </span>
                </div>
              </div>
            </div>

            <div className={styles.rightColumn}>
              <form onSubmit={handleConfirm} id="customization-form" className={styles.formSpace}>

                {hasVariations && visibleVariations.length > 1 && (
                  <div className={styles.variationsCard}>
                    <div className={styles.variationsHeader}>
                      <label className={styles.variationsTitle}>
                        Modelos:
                      </label>
                      {selectedVariation && (
                        <span className={styles.selectedVariationPill}>
                          {selectedVariation.name}
                        </span>
                      )}
                    </div>

                    <div className={styles.variationsGrid}>
                      {visibleVariations.map((v) => {
                        const isSelected = selectedVariation?.id === v.id;

                        return (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => {
                              setSelectedVariation(v);
                              const defaultImg = (v.images && v.images.length > 0) ? v.images[0] : v.image;
                              setSelectedImage(defaultImg);
                              setScale(1);
                              setPosition({ x: 0, y: 0 });
                              setMissingFields({});
                            }}
                            className={isSelected ? styles.variationItemSelected : styles.variationItem}
                            title={`Modelo: ${v.name}`}
                          >
                            <div className={styles.variationImageWrap}>
                              <img
                                src={v.image}
                                alt={v.name}
                              />
                            </div>
                            <span className={styles.variationName}>
                              {v.name}
                            </span>
                            {isSelected && (
                              <span className={styles.variationCheck}>
                                <Check size={12} className="stroke-[3]" />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {(product.variationsNote || product.customizationSettings?.variationsNote) && (
                      <div className={styles.variationsNoticeBox}>
                        <Camera size={14} className={styles.variationsNoticeIcon} />
                        <span>{product.variationsNote || product.customizationSettings?.variationsNote}</span>
                      </div>
                    )}
                  </div>
                )}

                <div className={styles.fieldsContainer}>
                  {/* Nome na Lembrancinha (exibido se allowChildName !== false e aplicável ao modelo) */}
                  {(product.customizationSettings?.allowChildName !== false) &&
                    isFieldApplicable(product.customizationSettings?.childNameTargetVariations, selectedVariation) && (
                    <div ref={(el) => { fieldRefs.current['childName'] = el; }}>
                      {renderRequiredPing('childName')}
                      <label className={styles.formLabel}>
                        {product.customizationSettings?.childNameLabel || 'Nome na Lembrancinha'}{' '}
                        {product.customizationSettings?.childNameRequired !== false ? (
                          <span className={styles.reqStar}>*</span>
                        ) : (
                          <span style={{ fontSize: '0.75rem', fontWeight: 400, color: '#8C7A6B' }}>(opcional)</span>
                        )}
                      </label>
                      <input
                        type="text"
                        placeholder={
                          product.customizationSettings?.childNamePlaceholder && product.customizationSettings.childNamePlaceholder.trim()
                            ? product.customizationSettings.childNamePlaceholder.trim()
                            : "Ex: Professora Leandra, Luís..."
                        }
                        value={childName}
                        onChange={(e) => {
                          setChildName(e.target.value);
                          if (e.target.value.trim()) clearFieldError('childName');
                        }}
                        className={`${styles.formInput} ${missingFields['childName'] ? styles.inputError : ''}`}
                      />
                    </div>
                  )}

                  {(() => {
                    const ribbonList = product.customizationSettings?.ribbonColors && product.customizationSettings.ribbonColors.length > 0
                      ? product.customizationSettings.ribbonColors
                      : product.availableRibbonColors;
                    const shouldShow = product.customizationSettings?.allowRibbonColors ?? Boolean(ribbonList && ribbonList.length > 0);

                    if (!shouldShow || !ribbonList || ribbonList.length === 0) return null;

                    const isRibbonReq = Boolean(product.customizationSettings?.ribbonColorRequired);

                    return (
                      <div ref={(el) => { fieldRefs.current['ribbonColor'] = el; }}>
                        {renderRequiredPing('ribbonColor')}
                        <label className={styles.formLabel}>
                          Cor dos Laços / Fitas{' '}
                          {isRibbonReq ? (
                            <span className={styles.reqStar}>*</span>
                          ) : (
                            <span style={{ fontSize: '0.75rem', fontWeight: 400, color: '#8C7A6B' }}>(opcional)</span>
                          )}
                        </label>
                        <select
                          value={ribbonColor}
                          onChange={(e) => {
                            setRibbonColor(e.target.value);
                            if (e.target.value.trim()) clearFieldError('ribbonColor');
                          }}
                          className={`${styles.formInput} ${styles.formSelect} ${missingFields['ribbonColor'] ? styles.inputError : ''}`}
                        >
                          {isRibbonReq && <option value="">Selecione a cor do laço...</option>}
                          {ribbonList.map((color) => (
                            <option key={color} value={color}>
                              {color}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })()}

                  {/* Campos Extras Dinâmicos cadastrados no painel administrativo */}
                  {product.customizationSettings?.customFields && product.customizationSettings.customFields
                    .filter((field) => isFieldApplicable(field.targetVariations, selectedVariation))
                    .map((field) => {
                    const fieldKey = field.label && field.label.trim() ? field.label.trim() : field.id;
                    const isReq = field.required !== false;
                    const inputPlaceholder = field.placeholder && field.placeholder.trim()
                      ? field.placeholder.trim()
                      : (field.label ? `Ex: ${field.label}...` : 'Digite aqui...');
                    const fieldErrKey = `custom_${field.id}`;
                    const hasErr = Boolean(missingFields[fieldErrKey]);

                    return (
                      <div key={field.id} ref={(el) => { fieldRefs.current[fieldErrKey] = el; }}>
                        {renderRequiredPing(fieldErrKey)}
                        <label className={styles.formLabel}>
                          {field.label}{' '}
                          {isReq ? (
                            <span className={styles.reqStar}>*</span>
                          ) : (
                            <span style={{ fontSize: '0.75rem', fontWeight: 400, color: '#8C7A6B' }}>(opcional)</span>
                          )}
                        </label>
                        {field.type === 'textarea' ? (
                          <textarea
                            rows={2}
                            placeholder={inputPlaceholder}
                            value={customFieldValues[fieldKey] || ''}
                            onChange={(e) => {
                              const v = e.target.value;
                              setCustomFieldValues((prev) => ({ ...prev, [fieldKey]: v }));
                              if (v.trim()) clearFieldError(fieldErrKey);
                            }}
                            className={`${styles.formTextarea} ${hasErr ? styles.inputError : ''}`}
                          />
                        ) : field.type === 'select' ? (
                          <select
                            value={customFieldValues[fieldKey] || ''}
                            onChange={(e) => {
                              const v = e.target.value;
                              setCustomFieldValues((prev) => ({ ...prev, [fieldKey]: v }));
                              if (v.trim()) clearFieldError(fieldErrKey);
                            }}
                            className={`${styles.formSelect} ${hasErr ? styles.inputError : ''}`}
                          >
                            <option value="">
                              {field.placeholder?.trim() || `Selecione ${field.label || 'uma opção'}...`}
                            </option>
                            {field.options && field.options.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            placeholder={inputPlaceholder}
                            value={customFieldValues[fieldKey] || ''}
                            onChange={(e) => {
                              const v = e.target.value;
                              setCustomFieldValues((prev) => ({ ...prev, [fieldKey]: v }));
                              if (v.trim()) clearFieldError(fieldErrKey);
                            }}
                            className={`${styles.formInput} ${hasErr ? styles.inputError : ''}`}
                          />
                        )}
                      </div>
                    );
                  })}

                  {(product.customizationSettings?.allowNotes !== false) && (
                    <div>
                      <label className={styles.formLabel}>
                        Observações (opcional)
                      </label>
                      <textarea
                        rows={2}
                        placeholder={
                          product.customizationSettings?.notesPlaceholder && product.customizationSettings.notesPlaceholder.trim()
                            ? product.customizationSettings.notesPlaceholder.trim()
                            : "Conte sua ideia! Tema, cores, frase ou detalhes..."
                        }
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        className={styles.formTextarea}
                      />
                    </div>
                  )}
                </div>

                {sortedDiscounts.length > 0 && (
                  <div style={{
                    marginBottom: '1.25rem',
                    padding: '0.9rem 1rem',
                    borderRadius: '0.85rem',
                    backgroundColor: '#FDFBF7',
                    border: '1px solid #EFE5D8',
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.65rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <Tag size={15} color="#9C7A3C" />
                        <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#4A3428' }}>
                          Preço Promocional por Quantidade
                        </span>
                      </div>
                      <span style={{ fontSize: '0.72rem', color: '#8C7769' }}>
                        Clique para selecionar
                      </span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${1 + sortedDiscounts.length}, minmax(0, 1fr))`, gap: '0.5rem' }}>
                      <button
                        type="button"
                        onClick={() => setQuantity(product.minQuantity || 1)}
                        style={{
                          cursor: 'pointer',
                          padding: '0.55rem 0.45rem',
                          borderRadius: '0.55rem',
                          backgroundColor: currentPrice === baseVariationPrice && currentQuantity < (sortedDiscounts[sortedDiscounts.length - 1]?.minQuantity || 999) ? '#FFF7ED' : '#FFFFFF',
                          border: currentPrice === baseVariationPrice && currentQuantity < (sortedDiscounts[sortedDiscounts.length - 1]?.minQuantity || 999) ? '2px solid #D97706' : '1px solid #E5E7EB',
                          textAlign: 'center',
                          transition: 'all 0.15s ease',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                        }}
                      >
                        <span style={{ fontSize: '0.72rem', color: '#6B7280', fontWeight: 600 }}>
                          {product.minQuantity > 1 ? `${product.minQuantity} un` : '1 un'}
                        </span>
                        <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#1F2937', marginTop: 2 }}>
                          {baseVariationPrice.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                        </span>
                        <span style={{ fontSize: '0.65rem', color: '#9CA3AF' }}>cada</span>
                      </button>

                      {[...sortedDiscounts].reverse().map((tier) => {
                        const isCurrentTier = currentPrice === tier.price;
                        const discountPct = Math.round(((baseVariationPrice - tier.price) / baseVariationPrice) * 100);

                        return (
                          <button
                            key={tier.minQuantity}
                            type="button"
                            onClick={() => setQuantity(tier.minQuantity)}
                            style={{
                              cursor: 'pointer',
                              padding: '0.55rem 0.45rem',
                              borderRadius: '0.55rem',
                              backgroundColor: isCurrentTier ? '#ECFDF5' : '#FFFFFF',
                              border: isCurrentTier ? '2px solid #059669' : '1px solid #E5E7EB',
                              textAlign: 'center',
                              position: 'relative',
                              transition: 'all 0.15s ease',
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                            }}
                          >
                            {discountPct > 0 && (
                              <span style={{
                                position: 'absolute',
                                top: -8,
                                right: 2,
                                backgroundColor: '#059669',
                                color: '#FFFFFF',
                                fontSize: '0.6rem',
                                fontWeight: 800,
                                padding: '1px 5px',
                                borderRadius: '9999px',
                              }}>
                                -{discountPct}%
                              </span>
                            )}
                            <span style={{ fontSize: '0.72rem', color: isCurrentTier ? '#065F46' : '#6B7280', fontWeight: 700 }}>
                              {tier.minQuantity}+ un
                            </span>
                            <span style={{ fontSize: '0.85rem', fontWeight: 800, color: isCurrentTier ? '#047857' : '#1F2937', marginTop: 2 }}>
                              {tier.price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                            </span>
                            <span style={{ fontSize: '0.65rem', color: isCurrentTier ? '#059669' : '#9CA3AF' }}>cada</span>
                          </button>
                        );
                      })}
                    </div>

                    {nextDiscount && (
                      <div style={{
                        marginTop: '0.65rem',
                        fontSize: '0.75rem',
                        color: '#92400E',
                        backgroundColor: '#FEF3C7',
                        padding: '0.4rem 0.65rem',
                        borderRadius: '0.45rem',
                        fontWeight: 600,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                      }}>
                        <span>💡</span>
                        <span>
                          Adicione mais <strong>{nextDiscount.neededQty} {product.unit}</strong> para pagar apenas <strong>{nextDiscount.discountPrice.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</strong> cada!
                        </span>
                      </div>
                    )}
                  </div>
                )}

                <div className={styles.qtySection}>
                  <div>
                    <span className={styles.qtyLabel}>
                      Quantidade ({product.unit})
                    </span>
                    {product.minQuantity > 1 && (
                      <span className={styles.minQtyNote}>
                        Pedido mínimo: {product.minQuantity} unidades
                      </span>
                    )}
                  </div>

                  <div className={styles.qtyControl}>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(product.minQuantity || 1, (q || 0) - 1))}
                      disabled={quantity <= (product.minQuantity || 1)}
                      className={styles.qtyBtn}
                      aria-label="Diminuir quantidade"
                    >
                      -
                    </button>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={product.minQuantity || 1}
                      value={quantity || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '') {
                          setQuantity(0);
                        } else {
                          const parsed = parseInt(val, 10);
                          if (!isNaN(parsed) && parsed >= 0) {
                            setQuantity(parsed);
                          }
                        }
                      }}
                      onBlur={() => {
                        const min = product.minQuantity || 1;
                        if (!quantity || quantity < min) {
                          setQuantity(min);
                        }
                      }}
                      className={styles.qtyInput}
                      aria-label="Digitar quantidade"
                    />
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => (q || 0) + 1)}
                      className={styles.qtyBtn}
                      aria-label="Aumentar quantidade"
                    >
                      +
                    </button>
                  </div>
                </div>
              </form>
            </div>

          </div>
        </div>

        <div className={styles.modalFooter}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <span className={styles.subtotalLabel}>
                Subtotal ({currentQuantity} {product.unit})
              </span>
              {currentPrice < baseVariationPrice && (
                <span style={{
                  backgroundColor: '#ECFDF5',
                  color: '#059669',
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  padding: '1px 6px',
                  borderRadius: '9999px',
                  border: '1px solid #A7F3D0'
                }}>
                  Promoção aplicada!
                </span>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.45rem' }}>
              <span className={styles.subtotalValue}>
                {subtotal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
              </span>
              <span style={{ fontSize: '0.75rem', color: '#6B7280' }}>
                ({currentPrice.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} cada)
              </span>
            </div>
          </div>

          <button
            type="submit"
            form="customization-form"
            className={styles.submitBtn}
          >
            <Check size={18} />
            <span>Adicionar ao Pedido</span>
          </button>
        </div>
      </div>
    </div>
  );
}
