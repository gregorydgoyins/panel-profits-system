import { useState, useMemo } from 'react';
import { ChevronDown, Check, Shield, Star, Pencil, Award } from 'lucide-react';

type GradingCompany = 'CGC' | 'PGX' | 'CBCS' | 'RAW';
type LabelType = 'universal' | 'qualified' | 'modified' | 'signature';

interface VariantExpression {
  id: string;
  gradingCompany: GradingCompany;
  grade: number | null;
  labelType: LabelType;
  price: number;
  priceChange: number;
  available: boolean;
}

interface VariantCollapseSelectorProps {
  spineId: string;
  displayName: string;
  currentExpression: VariantExpression;
  expressions: VariantExpression[];
  onExpressionChange: (expression: VariantExpression) => void;
}

const COMPANY_CONFIG: Record<GradingCompany, { color: string; bgColor: string; weight: number }> = {
  CGC: { color: '#f5c518', bgColor: 'rgba(245, 197, 24, 0.15)', weight: 1.0 },
  CBCS: { color: '#22c55e', bgColor: 'rgba(34, 197, 94, 0.15)', weight: 0.90 },
  PGX: { color: '#3b82f6', bgColor: 'rgba(59, 130, 246, 0.15)', weight: 0.85 },
  RAW: { color: '#a1a1aa', bgColor: 'rgba(161, 161, 170, 0.15)', weight: 0.0 },
};

const LABEL_CONFIG: Record<LabelType, { color: string; bgColor: string; icon: typeof Shield; name: string }> = {
  universal: { color: '#3b82f6', bgColor: 'rgba(59, 130, 246, 0.15)', icon: Shield, name: 'Universal' },
  qualified: { color: '#22c55e', bgColor: 'rgba(34, 197, 94, 0.15)', icon: Check, name: 'Qualified' },
  modified: { color: '#a855f7', bgColor: 'rgba(168, 85, 247, 0.15)', icon: Pencil, name: 'Modified' },
  signature: { color: '#eab308', bgColor: 'rgba(234, 179, 8, 0.15)', icon: Star, name: 'Signature' },
};

const GRADE_TIERS = [10.0, 9.9, 9.8, 9.6, 9.4, 9.2, 9.0, 8.5, 8.0, 7.5, 7.0, 6.5, 6.0, 5.5, 5.0, 4.5, 4.0, 3.5, 3.0, 2.5, 2.0, 1.5, 1.0, 0.5];

function formatPrice(price: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(price);
}

function formatGrade(grade: number | null): string {
  if (grade === null) return 'RAW';
  return grade.toFixed(1);
}

export function VariantCollapseSelector({
  currentExpression,
  expressions,
  onExpressionChange,
}: VariantCollapseSelectorProps) {
  const [isCompanyOpen, setIsCompanyOpen] = useState(false);
  const [isGradeOpen, setIsGradeOpen] = useState(false);
  const [isLabelOpen, setIsLabelOpen] = useState(false);

  const availableCompanies = useMemo(() => {
    const companies = new Set(expressions.filter(e => e.available).map(e => e.gradingCompany));
    return (['CGC', 'CBCS', 'PGX', 'RAW'] as GradingCompany[]).filter(c => companies.has(c));
  }, [expressions]);

  const availableGrades = useMemo(() => {
    return GRADE_TIERS.filter(g => 
      expressions.some(e => e.available && e.gradingCompany === currentExpression.gradingCompany && e.grade === g)
    );
  }, [expressions, currentExpression.gradingCompany]);

  const availableLabels = useMemo(() => {
    return (['universal', 'qualified', 'modified', 'signature'] as LabelType[]).filter(l =>
      expressions.some(e => 
        e.available && 
        e.gradingCompany === currentExpression.gradingCompany && 
        e.grade === currentExpression.grade &&
        e.labelType === l
      )
    );
  }, [expressions, currentExpression.gradingCompany, currentExpression.grade]);

  const handleCompanySelect = (company: GradingCompany) => {
    const newExpression = expressions.find(e => 
      e.available && 
      e.gradingCompany === company &&
      (company === 'RAW' || e.grade === currentExpression.grade || e.grade !== null)
    );
    if (newExpression) {
      onExpressionChange(newExpression);
    }
    setIsCompanyOpen(false);
  };

  const handleGradeSelect = (grade: number) => {
    const newExpression = expressions.find(e => 
      e.available && 
      e.gradingCompany === currentExpression.gradingCompany &&
      e.grade === grade &&
      e.labelType === currentExpression.labelType
    ) || expressions.find(e => 
      e.available && 
      e.gradingCompany === currentExpression.gradingCompany &&
      e.grade === grade
    );
    if (newExpression) {
      onExpressionChange(newExpression);
    }
    setIsGradeOpen(false);
  };

  const handleLabelSelect = (label: LabelType) => {
    const newExpression = expressions.find(e => 
      e.available && 
      e.gradingCompany === currentExpression.gradingCompany &&
      e.grade === currentExpression.grade &&
      e.labelType === label
    );
    if (newExpression) {
      onExpressionChange(newExpression);
    }
    setIsLabelOpen(false);
  };

  const companyConfig = COMPANY_CONFIG[currentExpression.gradingCompany];
  const labelConfig = LABEL_CONFIG[currentExpression.labelType];
  const LabelIcon = labelConfig.icon;
  const isRaw = currentExpression.gradingCompany === 'RAW';

  return (
    <div 
      style={{ 
        display: 'flex', 
        flexDirection: 'column', 
        gap: '12px',
        padding: '16px',
        backgroundColor: 'rgba(0, 0, 0, 0.4)',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        borderRadius: '8px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
        <span style={{ fontSize: '11px', color: '#71717a', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Market Expression
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ 
            fontSize: '18px', 
            fontWeight: 600, 
            color: currentExpression.priceChange >= 0 ? '#22c55e' : '#ef4444' 
          }}>
            {formatPrice(currentExpression.price)}
          </span>
          <span style={{ 
            fontSize: '12px', 
            color: currentExpression.priceChange >= 0 ? '#22c55e' : '#ef4444' 
          }}>
            {currentExpression.priceChange >= 0 ? '+' : ''}{currentExpression.priceChange.toFixed(2)}%
          </span>
        </div>
      </div>

      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: '1', minWidth: '100px' }}>
          <button
            onClick={() => { setIsCompanyOpen(!isCompanyOpen); setIsGradeOpen(false); setIsLabelOpen(false); }}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '10px 12px',
              backgroundColor: companyConfig.bgColor,
              border: `1px solid ${companyConfig.color}40`,
              borderRadius: '6px',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Award style={{ width: '14px', height: '14px', color: companyConfig.color }} />
              <span style={{ fontSize: '13px', fontWeight: 500, color: companyConfig.color }}>
                {currentExpression.gradingCompany}
              </span>
            </div>
            <ChevronDown 
              style={{ 
                width: '14px', 
                height: '14px', 
                color: companyConfig.color,
                transform: isCompanyOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                transition: 'transform 0.15s ease',
              }} 
            />
          </button>

          {isCompanyOpen && (
            <div style={{
              position: 'absolute',
              top: '100%',
              left: 0,
              right: 0,
              marginTop: '4px',
              backgroundColor: '#18181b',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '6px',
              zIndex: 50,
              overflow: 'hidden',
            }}>
              {availableCompanies.map(company => {
                const config = COMPANY_CONFIG[company];
                const isSelected = company === currentExpression.gradingCompany;
                return (
                  <button
                    key={company}
                    onClick={() => handleCompanySelect(company)}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '10px 12px',
                      backgroundColor: isSelected ? config.bgColor : 'transparent',
                      border: 'none',
                      cursor: 'pointer',
                      transition: 'background-color 0.1s ease',
                    }}
                    onMouseEnter={e => !isSelected && (e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.05)')}
                    onMouseLeave={e => !isSelected && (e.currentTarget.style.backgroundColor = 'transparent')}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Award style={{ width: '14px', height: '14px', color: config.color }} />
                      <span style={{ fontSize: '13px', color: config.color }}>{company}</span>
                    </div>
                    {isSelected && <Check style={{ width: '14px', height: '14px', color: config.color }} />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {!isRaw && (
          <>
            <div style={{ position: 'relative', flex: '1', minWidth: '80px' }}>
              <button
                onClick={() => { setIsGradeOpen(!isGradeOpen); setIsCompanyOpen(false); setIsLabelOpen(false); }}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 12px',
                  backgroundColor: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                <span style={{ fontSize: '13px', fontWeight: 600, color: '#fff' }}>
                  {formatGrade(currentExpression.grade)}
                </span>
                <ChevronDown 
                  style={{ 
                    width: '14px', 
                    height: '14px', 
                    color: '#a1a1aa',
                    transform: isGradeOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                    transition: 'transform 0.15s ease',
                  }} 
                />
              </button>

              {isGradeOpen && (
                <div style={{
                  position: 'absolute',
                  top: '100%',
                  left: 0,
                  right: 0,
                  marginTop: '4px',
                  backgroundColor: '#18181b',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: '6px',
                  zIndex: 50,
                  maxHeight: '240px',
                  overflowY: 'auto',
                }}>
                  {availableGrades.map(grade => {
                    const isSelected = grade === currentExpression.grade;
                    return (
                      <button
                        key={grade}
                        onClick={() => handleGradeSelect(grade)}
                        style={{
                          width: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '10px 12px',
                          backgroundColor: isSelected ? 'rgba(255, 255, 255, 0.1)' : 'transparent',
                          border: 'none',
                          cursor: 'pointer',
                          transition: 'background-color 0.1s ease',
                        }}
                        onMouseEnter={e => !isSelected && (e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.05)')}
                        onMouseLeave={e => !isSelected && (e.currentTarget.style.backgroundColor = 'transparent')}
                      >
                        <span style={{ fontSize: '13px', color: '#fff' }}>{formatGrade(grade)}</span>
                        {isSelected && <Check style={{ width: '14px', height: '14px', color: '#22c55e' }} />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div style={{ position: 'relative', flex: '1', minWidth: '120px' }}>
              <button
                onClick={() => { setIsLabelOpen(!isLabelOpen); setIsCompanyOpen(false); setIsGradeOpen(false); }}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 12px',
                  backgroundColor: labelConfig.bgColor,
                  border: `1px solid ${labelConfig.color}40`,
                  borderRadius: '6px',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <LabelIcon style={{ width: '14px', height: '14px', color: labelConfig.color }} />
                  <span style={{ fontSize: '13px', fontWeight: 500, color: labelConfig.color }}>
                    {labelConfig.name}
                  </span>
                </div>
                <ChevronDown 
                  style={{ 
                    width: '14px', 
                    height: '14px', 
                    color: labelConfig.color,
                    transform: isLabelOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                    transition: 'transform 0.15s ease',
                  }} 
                />
              </button>

              {isLabelOpen && (
                <div style={{
                  position: 'absolute',
                  top: '100%',
                  left: 0,
                  right: 0,
                  marginTop: '4px',
                  backgroundColor: '#18181b',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: '6px',
                  zIndex: 50,
                  overflow: 'hidden',
                }}>
                  {availableLabels.map(label => {
                    const config = LABEL_CONFIG[label];
                    const Icon = config.icon;
                    const isSelected = label === currentExpression.labelType;
                    return (
                      <button
                        key={label}
                        onClick={() => handleLabelSelect(label)}
                        style={{
                          width: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '10px 12px',
                          backgroundColor: isSelected ? config.bgColor : 'transparent',
                          border: 'none',
                          cursor: 'pointer',
                          transition: 'background-color 0.1s ease',
                        }}
                        onMouseEnter={e => !isSelected && (e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.05)')}
                        onMouseLeave={e => !isSelected && (e.currentTarget.style.backgroundColor = 'transparent')}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <Icon style={{ width: '14px', height: '14px', color: config.color }} />
                          <span style={{ fontSize: '13px', color: config.color }}>{config.name}</span>
                        </div>
                        {isSelected && <Check style={{ width: '14px', height: '14px', color: config.color }} />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      <div style={{ 
        display: 'flex', 
        alignItems: 'center', 
        gap: '6px',
        paddingTop: '8px',
        borderTop: '1px solid rgba(255, 255, 255, 0.06)',
      }}>
        <span style={{ fontSize: '10px', color: '#52525b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          {expressions.filter(e => e.available).length} expressions available
        </span>
        <span style={{ fontSize: '10px', color: '#3f3f46' }}>•</span>
        <span style={{ fontSize: '10px', color: '#52525b' }}>
          {isRaw ? 'Ungraded condition' : `${currentExpression.gradingCompany} ${formatGrade(currentExpression.grade)} ${labelConfig.name}`}
        </span>
      </div>
    </div>
  );
}

export type { VariantExpression, GradingCompany, LabelType };
