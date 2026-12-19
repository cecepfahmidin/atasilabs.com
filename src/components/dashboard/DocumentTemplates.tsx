'use client';

import React from 'react';
import {
  Box,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  Button,
  Divider,
  Grid,
  Tooltip,
} from '@mui/material';
import { Print as PrintIcon, ContentCopy as CopyIcon, Gesture as DrawIcon, VerifiedUser as VerifiedIcon, CheckCircle as CheckIcon } from '@mui/icons-material';
import { CIFData, RSDData, MoUData, SPKData, BASTData, DigitalSignatureData, QAData } from '../../types';
import { AtasiLabsLogo } from '../common/AtasiLabsLogo';
import { useApp } from '../../context/AppContext';
import { numberToWordsIDR } from '../../lib/documentGenerator';

export function parseIndonesianDateParts(dateStr?: string) {
  if (!dateStr) {
    return {
      dayName: '............',
      dayNum: '........',
      monthName: '........',
      yearNum: '202...',
      formattedDate: '../../20..',
    };
  }

  let d: Date;
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [y, m, day] = dateStr.split('-').map(Number);
    d = new Date(y, m - 1, day);
  } else {
    d = new Date(dateStr);
  }

  if (isNaN(d.getTime())) {
    return {
      dayName: '............',
      dayNum: '........',
      monthName: '........',
      yearNum: '202...',
      formattedDate: dateStr,
    };
  }

  const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];

  const dayName = days[d.getDay()];
  const dayNum = String(d.getDate());
  const monthName = months[d.getMonth()];
  const yearNum = String(d.getFullYear());
  const formattedDate = `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}/${d.getFullYear()}`;

  return { dayName, dayNum, monthName, yearNum, formattedDate };
}

export function formatIndonesianDateLong(dateStr?: string): string {
  if (!dateStr || dateStr === '-' || dateStr === '....') {
    return new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  const trimmed = dateStr.trim();
  if (/^\d{1,2}\s+[A-Za-z]+\s+\d{4}$/.test(trimmed)) {
    return trimmed;
  }

  let d: Date;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [y, m, day] = trimmed.split('-').map(Number);
    d = new Date(y, m - 1, day);
  } else {
    d = new Date(trimmed);
  }

  if (isNaN(d.getTime())) return dateStr;

  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];
  return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

/**
 * DocListItem: Standardized document list item with hanging indent, number alignment,
 * bullet alignment, and consistent hierarchy across all document templates.
 */
interface DocListItemProps {
  num?: string | React.ReactNode;
  children: React.ReactNode;
  level?: 1 | 2 | 3;
  mb?: number | string;
  boldNum?: boolean;
}

const DocListItem: React.FC<DocListItemProps> = ({
  num,
  children,
  level = 1,
  mb = 0.5,
  boldNum = true,
}) => {
  const levelIndent = level === 1 ? 0 : level === 2 ? '1.25rem' : '2.5rem';
  const prefixWidth = level === 1 ? '1.5rem' : level === 2 ? '1.5rem' : '1.25rem';

  if (!num) {
    return (
      <Box sx={{ pl: levelIndent, mb, color: '#334155', fontSize: '0.85rem', lineHeight: 1.6 }}>
        {children}
      </Box>
    );
  }

  return (
    <Box
      className="doc-list-item"
      sx={{
        display: 'flex',
        alignItems: 'flex-start',
        pl: levelIndent,
        mb: mb,
        width: '100%',
      }}
    >
      <Box
        className="doc-list-prefix"
        sx={{
          minWidth: prefixWidth,
          width: prefixWidth,
          flexShrink: 0,
          fontWeight: boldNum ? 700 : 400,
          color: '#0f172a',
          fontSize: '0.85rem',
          lineHeight: 1.6,
          userSelect: 'none',
        }}
      >
        {num}
      </Box>
      <Box
        className="doc-list-content"
        sx={{
          flex: 1,
          color: '#334155',
          fontSize: '0.85rem',
          lineHeight: 1.6,
        }}
      >
        {children}
      </Box>
    </Box>
  );
};

interface DocumentTemplateProps {
  type: 'CIF' | 'RSD' | 'MOU' | 'SPK' | 'BAST' | 'QA';
  data: CIFData | RSDData | MoUData | SPKData | BASTData | QAData;
  onPrint?: () => void;
  onSignParty1?: () => void;
  onSignParty2?: () => void;
  onUpdateQA?: (updatedQa: QAData) => void;
}

export const DocumentTemplates: React.FC<DocumentTemplateProps> = ({
  type,
  data,
  onPrint,
  onSignParty1,
  onSignParty2,
  onUpdateQA,
}) => {
  const { showNotification, currentUser, users } = useApp();
  const isClientRole = currentUser?.role === 'CLIENT';
  const isFreelancerRole = currentUser?.role === 'FREELANCER';

  const getDynamicSignerRole = (name?: string, fallbackRole?: string): string => {
    if (name && users && users.length > 0) {
      const matched = users.find((u) => u.name.trim().toLowerCase() === name.trim().toLowerCase());
      if (matched) {
        switch (matched.role) {
          case 'CEO':
            return 'Chief Executive Officer (CEO)';
          case 'CTO':
            return 'Chief Technology Officer (CTO)';
          case 'CMO':
            return 'Chief Marketing Officer (CMO)';
          case 'ADMIN':
            return 'System Administrator (ADMIN)';
          case 'DEVELOPER':
            return 'In-House Developer (DEVELOPER)';
          case 'FREELANCER':
            return 'Mitra / Freelance Developer (FREELANCER)';
          case 'CLIENT':
            return 'Klien / Enterprise Customer (CLIENT)';
          default:
            return matched.role;
        }
      }
    }
    return fallbackRole || 'Penanggung Jawab';
  };

  const handlePrint = () => {
    if (onPrint) {
      onPrint();
    } else {
      window.print();
    }
  };

  const handleCopyText = (summaryText: string) => {
    try {
      navigator.clipboard.writeText(summaryText);
      showNotification('Ringkasan teks dokumen berhasil disalin ke clipboard!', 'success');
    } catch {
      showNotification('Gagal menyalin teks ke clipboard', 'error');
    }
  };

  // Shared Signature Block & Audit Trail Footer
  const DocumentSignatureFooter = ({
    locationCity = 'Subang',
    dateStr = '',
    party1Title = 'PIHAK PERTAMA',
    party1Sub = 'ATASILABS',
    party1Name = '',
    party1Role = '',
    party1Sig,
    onSignParty1Cb,
    party2Title = 'PIHAK KEDUA',
    party2Sub = '',
    party2Name = '',
    party2Role = '',
    party2Sig,
    onSignParty2Cb,
    isSingleSigner = false,
  }: {
    locationCity?: string;
    dateStr?: string;
    party1Title?: string;
    party1Sub?: string;
    party1Name?: string;
    party1Role?: string;
    party1Sig?: DigitalSignatureData;
    onSignParty1Cb?: () => void;
    party2Title?: string;
    party2Sub?: string;
    party2Name?: string;
    party2Role?: string;
    party2Sig?: DigitalSignatureData;
    onSignParty2Cb?: () => void;
    isSingleSigner?: boolean;
  }) => {
    const finalParty1Name = party1Sig?.auditTrail?.signedBy || party1Name;
    const finalParty1Role = party1Sig?.auditTrail?.signerRole || getDynamicSignerRole(finalParty1Name, party1Role);
    const finalParty2Name = party2Sig?.auditTrail?.signedBy || party2Name;
    const finalParty2Role = party2Sig?.auditTrail?.signerRole || getDynamicSignerRole(finalParty2Name, party2Role);

    return (
      <Box className="signature-block avoid-break" sx={{ mt: 5, pt: 1, mb: '1.2cm' }}>
        <Grid container spacing={{ xs: 1.5, sm: 3 }} justifyContent={isSingleSigner ? 'flex-end' : 'space-between'}>
          <Grid item xs={6} sm={isSingleSigner ? 5 : 6} textAlign="center">
            {isSingleSigner ? (
              <Typography variant="caption" display="block" textAlign="center" sx={{ mb: 1, color: 'text.secondary' }}>
                {locationCity}, {formatIndonesianDateLong(dateStr)}
              </Typography>
            ) : (
              <Box sx={{ minHeight: '1.25rem', mb: 1 }} />
            )}
            <Typography variant="caption" display="block" color="text.secondary">{party1Title}</Typography>
            <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>{party1Sub}</Typography>

            {/* Canvas Signature Image */}
            {party1Sig?.signatureBase64 ? (
              <Box
                component="img"
                src={party1Sig.signatureBase64}
                alt="Tanda Tangan Pihak 1"
                sx={{ height: 60, maxWidth: 180, objectFit: 'contain', mx: 'auto', my: 0.5, display: 'block' }}
              />
            ) : (
              <Box sx={{ height: 50, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {!isClientRole && !isFreelancerRole && onSignParty1Cb && (
                  <Button
                    size="small"
                    variant="outlined"
                    color="primary"
                    className="no-print"
                    startIcon={<DrawIcon sx={{ fontSize: 13 }} />}
                    onClick={onSignParty1Cb}
                    sx={{ fontSize: '0.68rem', py: 0.2, fontWeight: 700 }}
                  >
                    Tanda Tangani
                  </Button>
                )}
              </Box>
            )}

            <Typography variant="body2" sx={{ fontWeight: 800, color: '#0f172a', textDecoration: 'underline', textUnderlineOffset: '3px', pt: 0.5, display: 'inline-block', px: 1 }}>
              {finalParty1Name || '....................'}
            </Typography>
            <Typography variant="caption" color="text.secondary" display="block" sx={{ fontWeight: 600, mt: 0.3 }}>{finalParty1Role}</Typography>
          </Grid>

          {!isSingleSigner && (
            <Grid item xs={6} sm={6} textAlign="center">
              <Typography variant="caption" display="block" textAlign="center" sx={{ mb: 1, color: 'text.secondary' }}>
                {locationCity}, {formatIndonesianDateLong(dateStr)}
              </Typography>
              <Typography variant="caption" display="block" color="text.secondary">{party2Title}</Typography>
              <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>{party2Sub}</Typography>

              {/* Canvas Signature Image */}
              {party2Sig?.signatureBase64 ? (
                <Box
                  component="img"
                  src={party2Sig.signatureBase64}
                  alt="Tanda Tangan Pihak 2"
                  sx={{ height: 60, maxWidth: 180, objectFit: 'contain', mx: 'auto', my: 0.5, display: 'block' }}
                />
              ) : (
                <Box sx={{ height: 50, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {(!isFreelancerRole || type === 'SPK') && onSignParty2Cb && (
                    <Button
                      size="small"
                      variant="outlined"
                      color="secondary"
                      className="no-print"
                      startIcon={<DrawIcon sx={{ fontSize: 13 }} />}
                      onClick={onSignParty2Cb}
                      sx={{ fontSize: '0.68rem', py: 0.2, fontWeight: 700 }}
                    >
                      Tanda Tangani
                    </Button>
                  )}
                </Box>
              )}

              <Typography variant="body2" sx={{ fontWeight: 800, color: '#0f172a', textDecoration: 'underline', textUnderlineOffset: '3px', pt: 0.5, display: 'inline-block', px: 1 }}>
                {finalParty2Name || '....................'}
              </Typography>
              <Typography variant="caption" color="text.secondary" display="block" sx={{ fontWeight: 600, mt: 0.3 }}>{finalParty2Role}</Typography>
            </Grid>
          )}
        </Grid>

        {/* Electronic Audit Trail Verification Badge */}
        {(party1Sig?.auditTrail || party2Sig?.auditTrail) && (
          <Paper
            variant="outlined"
            sx={{
              mt: 3,
              p: 1.5,
              borderRadius: 2,
              borderColor: '#10b981',
              bgcolor: 'rgba(16, 185, 129, 0.04)',
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
            }}
          >
            <VerifiedIcon sx={{ color: '#10b981', fontSize: 30, flexShrink: 0 }} />
            <Box sx={{ width: '100%' }}>
              <Typography variant="caption" sx={{ fontWeight: 800, color: '#047857', display: 'block', textTransform: 'uppercase', letterSpacing: 0.3 }}>
                VERIFIKASI TANDA TANGAN ELEKTRONIK & AUDIT TRAIL
              </Typography>
              {party1Sig?.auditTrail && (
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem', display: 'block' }}>
                  • <strong>{party1Title} ({party1Sig.auditTrail.signedBy}):</strong> Waktu: {party1Sig.auditTrail.signedAt} | IP: {party1Sig.auditTrail.ipAddress} | Ref Hash: {party1Sig.auditTrail.documentHash}
                </Typography>
              )}
              {party2Sig?.auditTrail && (
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem', display: 'block' }}>
                  • <strong>{party2Title} ({party2Sig.auditTrail.signedBy}):</strong> Waktu: {party2Sig.auditTrail.signedAt} | IP: {party2Sig.auditTrail.ipAddress} | Ref Hash: {party2Sig.auditTrail.documentHash}
                </Typography>
              )}
            </Box>
          </Paper>
        )}
      </Box>
    );
  };

  // Header Letterhead Component
  const Letterhead = ({ title }: { title: string }) => (
    <Box sx={{ mb: 3, pb: 2, borderBottom: '3px double #d97706' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Box>
          <AtasiLabsLogo height={36} />
          <Typography variant="caption" display="block" color="text.secondary" sx={{ mt: 0.5, fontSize: '0.72rem' }}>
            Jl. Cinangsi, RT 003 RW 001, Desa Cinangsi, Kec. Cibogo, Kab. Subang – Jawa Barat
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
            Website: www.atasilabs.com | Email: atasilabs@gmail.com
          </Typography>
        </Box>
        <Chip
          label="SOP INTERNAL ATASILABS"
          size="small"
          className="no-print"
          sx={{
            fontWeight: 800,
            fontSize: '0.65rem',
            backgroundColor: 'rgba(217, 119, 6, 0.15)',
            color: '#d97706',
          }}
        />
      </Box>
      <Box sx={{ mt: 2, textAlign: 'center' }}>
        <Typography variant="h6" sx={{ fontWeight: 800, textTransform: 'uppercase', letterSpacing: 0.5, color: '#b45309' }}>
          {title}
        </Typography>
      </Box>
    </Box>
  );

  // Render Client Intake Form (CIF)
  if (type === 'CIF') {
    const cif = data as CIFData;
    const copySummary = `[CLIENT INTAKE FORM (CIF)]\nNo: ${cif.docNumber}\nKlien: ${cif.clientName}\nPIC: ${cif.picName}\nKontak: ${cif.contact}\nTier: ${cif.tier}\nBudget: Rp ${cif.estimatedBudget?.toLocaleString('id-ID')}\nTarget Launch: ${cif.targetLaunchDate}`;

    // Helper for visual style rendering
    const vsObj = typeof cif.visualStyle === 'object' && cif.visualStyle !== null ? cif.visualStyle : {
      modern: typeof cif.visualStyle === 'string' && cif.visualStyle.includes('Modern'),
      professional: typeof cif.visualStyle === 'string' && cif.visualStyle.includes('Profesional'),
      elegant: typeof cif.visualStyle === 'string' && cif.visualStyle.includes('Elegant'),
      others: typeof cif.visualStyle === 'string' && !cif.visualStyle.includes('Modern') && !cif.visualStyle.includes('Profesional') && !cif.visualStyle.includes('Elegant') ? cif.visualStyle : '',
    };

    const headerYellow = '#f1ab00';
    const headerGreen = '#a8d08d';

    return (
      <Paper
        elevation={0}
        className="printable-document"
        sx={{
          p: 0,
          borderRadius: 3,
          border: '1px solid rgba(0,0,0,0.12)',
          bgcolor: '#FFFFFF',
          color: '#0f172a',
          fontFamily: 'Inter, Arial, sans-serif',
          boxShadow: '0 4px 24px rgba(0,0,0,0.15)',
          position: 'relative',
          overflow: 'hidden',
          width: '100%',
          maxWidth: '100%',
          boxSizing: 'border-box',
          '& .MuiTypography-root': { color: 'inherit' },
          '& .MuiTypography-colorTextSecondary': { color: '#475569 !important' },
          '& .MuiTableCell-root': { color: '#0f172a' },
        }}
      >
        {/* Full-bleed Background Header SVG Banner (public/header.svg) - Rapat Ke Paling Atas (top: 0) */}
        <Box
          className="repeat-page-header-bg"
          sx={{
            width: '100%',
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            zIndex: 0,
            pointerEvents: 'none',
          }}
        >
          <Box
            component="img"
            src="/header.svg"
            alt="Header Background Atasilabs"
            sx={{
              width: '100%',
              height: 'auto',
              display: 'block',
            }}
          />
        </Box>

        {/* Full-bleed Background Footer SVG Banner (public/footer.svg) - Rapat Ke Paling Bawah (bottom: 0) */}
        <Box
          className="repeat-page-footer-bg"
          sx={{
            width: '100%',
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            zIndex: 0,
            pointerEvents: 'none',
          }}
        >
          <Box
            component="img"
            src="/footer.svg"
            alt="Footer Background Atasilabs"
            sx={{
              width: '100%',
              height: 'auto',
              position: 'absolute',
              bottom: 0,
              left: 0,
              display: 'block',
            }}
          />
        </Box>

        {/* Multi-Page Print Layout Table Container (Menjamin Header & Footer Spacing Berulang di Setiap Laman Cetak) */}
        <table className="print-layout-table" style={{ width: '100%', borderCollapse: 'collapse', border: 'none', margin: 0, padding: 0 }}>
          <thead>
            <tr>
              <th style={{ padding: 0, margin: 0, border: 'none', background: 'transparent', height: '4.0cm' }}>
                <div className="header-space" style={{ height: '4.0cm' }}></div>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={{ padding: 0, margin: 0, border: 'none', background: 'transparent' }}>
                {/* Document Content Body */}
                <Box
                  className="doc-content-body"
                  sx={{
                    position: 'relative',
                    zIndex: 1,
                    px: { xs: 2, sm: '1cm' },
                    pb: 1,
                  }}
                >
                  {/* Top Document Header Title & Metadata Table */}
                  <Box sx={{ width: '100%', display: 'block', mb: 2, clear: 'both' }}>
                    {/* 1. Judul Client Intake Form (CIF) Align Center (Baris 1 - Full Width) */}
                    <Box
                      className="doc-title-block"
                      sx={{
                        width: '100%',
                        display: 'block',
                        textAlign: 'center',
                        clear: 'both',
                        '@media screen': {
                          mt: { xs: 1, sm: '2cm' },
                          mb: { xs: 1.5, sm: 'calc(24px + 0.5cm)' },
                        },
                        '@media print': {
                          mt: 0,
                          mb: 3,
                        },
                      }}
                    >
                      <Typography variant="h6" sx={{ fontWeight: 800, color: '#0f172a', fontSize: { xs: '1.05rem', sm: '1.35rem' }, lineHeight: 1.2, textTransform: 'uppercase', letterSpacing: { xs: '0.02em', sm: '0.05em' }, display: 'block', width: '100%', textAlign: 'center' }}>
                        Client Intake Form (CIF)
                      </Typography>
                    </Box>

                    {/* 2. Metadata Table Rata Kanan (Baris 2 - Di Bawah Judul dengan Jarak Jelas) */}
                    <Box className="doc-metadata-container" sx={{ width: '100%', display: 'flex', justifyContent: { xs: 'stretch', sm: 'flex-end' }, alignItems: 'center', mt: { xs: 1, sm: 2 }, mb: { xs: 1.5, sm: 2 }, clear: 'both' }}>
                      <TableContainer component={Box} sx={{ border: '1px solid #000', borderRadius: 0, display: 'inline-block', bgcolor: 'transparent', width: { xs: '100%', sm: 'auto' }, maxWidth: { xs: '100%', sm: '300px' } }}>
                        <Table size="small" sx={{ width: '100%', '& .MuiTableCell-root': { py: 0.15, px: 0.8, fontSize: '0.68rem', lineHeight: 1.25, border: '1px solid #000', textAlign: 'left' } }}>
                          <TableBody>
                            <TableRow>
                              <TableCell sx={{ fontWeight: 700, bgcolor: 'transparent', width: '40%', py: 0.15, px: 0.8 }}>Nama Admin</TableCell>
                              <TableCell sx={{ py: 0.15, px: 0.8 }}>: {cif.adminName || '-'}</TableCell>
                            </TableRow>
                            <TableRow>
                              <TableCell sx={{ fontWeight: 700, bgcolor: 'transparent', py: 0.15, px: 0.8 }}>Tanggal</TableCell>
                              <TableCell sx={{ py: 0.15, px: 0.8 }}>: {cif.date || '-'}</TableCell>
                            </TableRow>
                            <TableRow>
                              <TableCell sx={{ fontWeight: 700, bgcolor: 'transparent', py: 0.15, px: 0.8 }}>Sumber Informasi</TableCell>
                              <TableCell sx={{ py: 0.15, px: 0.8 }}>: {cif.infoSource || '-'}</TableCell>
                            </TableRow>
                          </TableBody>
                        </Table>
                      </TableContainer>
                    </Box>
                  </Box>

                  {/* RINGKASAN EKSEKUTIF */}
                  <Box className="section-block" sx={{ mb: 1.5, mt: 1 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#000', mb: 0.5 }}>
                      RINGKASAN EKSEKUTIF
                    </Typography>
                    <Typography variant="body2" sx={{ color: '#334155', fontSize: '0.85rem', lineHeight: 1.5 }}>
                      Dokumen ini digunakan oleh tim admin (sales) untuk mencatat, mengorganisir dan menyetujui ringkasan kebutuhan proyek pengembangan website, aplikasi maupun produk digital berdasarkan hasil diskusi awal dengan klien.
                    </Typography>
                  </Box>

                  {/* 1. INFORMASI UMUM KLIEN DAN PROYEK */}
                  <Box className="section-block" sx={{ mb: 1.5, mt: 1 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, textTransform: 'uppercase', color: '#000', mb: 0.5 }}>
                      1. INFORMASI UMUM KLIEN DAN PROYEK
                    </Typography>
                    <Box sx={{ border: 'none', p: 0, m: 0 }}>
                      <Table size="small" sx={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #000', margin: '0 !important', padding: '0 !important', '& .MuiTableCell-root': { pt: 0.6, pb: 0.5, px: 1.5, border: '1px solid #000', fontSize: '0.85rem', lineHeight: 1.35, verticalAlign: 'middle' } }}>
                        <TableBody>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700, width: '32%', bgcolor: 'transparent' }}>Nama Klien/Perusahaan</TableCell>
                            <TableCell>{cif.clientName || '-'}</TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700, bgcolor: 'transparent' }}>Penanggung Jawab (PIC)*</TableCell>
                            <TableCell>{cif.picName || '-'}</TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700, bgcolor: 'transparent' }}>Kontak (Email/Whatsapp)</TableCell>
                            <TableCell>{cif.contact || '-'}</TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700, bgcolor: 'transparent' }}>Bidang Usaha/Industri</TableCell>
                            <TableCell>{cif.industry || '-'}</TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700, bgcolor: 'transparent' }}>Website (jika ada)</TableCell>
                            <TableCell>{cif.websiteUrl || '-'}</TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700, bgcolor: 'transparent' }}>Lokasi/Tempat Usaha Klien</TableCell>
                            <TableCell>{cif.businessLocation || '-'}</TableCell>
                          </TableRow>
                        </TableBody>
                      </Table>
                    </Box>
                    <Typography variant="caption" sx={{ fontStyle: 'italic', color: '#475569', mt: 0.5, display: 'block' }}>
                      *Jika perusahaan memiliki struktur manajemen yang kompleks
                    </Typography>
                  </Box>

                  {/* 2. PROFIL PROYEK & TUJUAN BISNIS */}
                  <Box className="section-block" sx={{ mb: 1.5, mt: 1 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, textTransform: 'uppercase', color: '#000', mb: 0.5 }}>
                      2. PROFIL PROYEK & TUJUAN BISNIS
                    </Typography>
                    <Box sx={{ border: 'none', p: 0, m: 0 }}>
                      <Table size="small" sx={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #000', margin: '0 !important', padding: '0 !important', '& .MuiTableCell-root': { border: '1px solid #000', fontSize: '0.85rem', lineHeight: 1.35 } }}>
                        <TableBody>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700, bgcolor: headerGreen, color: '#000', pt: 0.6, pb: 0.5, px: 1.5 }}>
                              Ringkasan Proyek
                            </TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell sx={{ pt: 0.6, pb: 0.5, px: 1.5, verticalAlign: 'middle' }}>
                              {cif.projectSummary || '-'}
                            </TableCell>
                          </TableRow>

                          <TableRow>
                            <TableCell sx={{ fontWeight: 700, bgcolor: headerGreen, color: '#000', pt: 0.6, pb: 0.5, px: 1.5 }}>
                              Tujuan Utama Pembuatan Website (Primary Goals)
                            </TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell sx={{ pt: 0.6, pb: 0.5, px: 1.5, verticalAlign: 'middle' }}>
                              {cif.primaryGoals || '-'}
                            </TableCell>
                          </TableRow>

                          <TableRow>
                            <TableCell sx={{ fontWeight: 700, bgcolor: headerGreen, color: '#000', pt: 0.6, pb: 0.5, px: 1.5 }}>
                              Target Audiens / Pengguna Website
                            </TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell sx={{ pt: 0.6, pb: 0.5, px: 1.5, verticalAlign: 'middle' }}>
                              {cif.targetAudience || '-'}
                            </TableCell>
                          </TableRow>
                        </TableBody>
                      </Table>
                    </Box>
                    <Typography variant="caption" sx={{ fontStyle: 'italic', color: '#475569', mt: 0.5, display: 'block' }}>
                      Note: Demografi (usia, profesi, lokasi) & Perilaku (apa yang di cari saat berkunjung ke website)
                    </Typography>
                  </Box>

                  {/* 3. RUANG LINGKUP & FITUR WEBSITE */}
                  <Box className="section-block" sx={{ mb: 1.5, mt: 1 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, textTransform: 'uppercase', color: '#000', mb: 0.5 }}>
                      3. RUANG LINGKUP & FITUR WEBSITE
                    </Typography>
                    <Box sx={{ border: 'none', p: 0, m: 0 }}>
                      <Table size="small" sx={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #000', margin: '0 !important', padding: '0 !important', '& .MuiTableCell-root': { pt: 0.6, pb: 0.5, px: 1.5, border: '1px solid #000', fontSize: '0.85rem', lineHeight: 1.35, verticalAlign: 'middle' } }}>
                        <TableHead>
                          <TableRow sx={{ bgcolor: headerYellow }}>
                            <TableCell sx={{ fontWeight: 800, width: '32%', color: '#000' }}>Kategori</TableCell>
                            <TableCell sx={{ fontWeight: 800, color: '#000' }}>Rincian Spesifikasi & Kebutuhan</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700 }}>Tipe Website/Tier</TableCell>
                            <TableCell>{cif.tier || '-'}</TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700 }}>Struktur Halaman</TableCell>
                            <TableCell>{cif.pageStructure || '-'}</TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700 }}>Fitur Utama</TableCell>
                            <TableCell>{cif.mainFeatures || '-'}</TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700 }}>Teknologi & Framework</TableCell>
                            <TableCell>{cif.techFramework || '-'}</TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700 }}>Lain – Lain</TableCell>
                            <TableCell>{cif.scopeOthers || '-'}</TableCell>
                          </TableRow>
                        </TableBody>
                      </Table>
                    </Box>
                  </Box>

                  {/* 4. DESAIN & BRANDING */}
                  <Box className="section-block" sx={{ mb: 1.5, mt: 1 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, textTransform: 'uppercase', color: '#000', mb: 0.5 }}>
                      4. DESAIN & BRANDING
                    </Typography>
                    <Box sx={{ border: 'none', p: 0, m: 0 }}>
                      <Table size="small" sx={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #000', margin: '0 !important', padding: '0 !important', '& .MuiTableCell-root': { pt: 0.6, pb: 0.5, px: 1.5, border: '1px solid #000', fontSize: '0.85rem', lineHeight: 1.35, verticalAlign: 'middle' } }}>
                        <TableHead>
                          <TableRow sx={{ bgcolor: headerYellow }}>
                            <TableCell sx={{ fontWeight: 800, width: '32%', color: '#000' }}>Kategori</TableCell>
                            <TableCell sx={{ fontWeight: 800, color: '#000' }}>Rincian Spesifikasi & Kebutuhan</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700 }}>Aset Branding Klien</TableCell>
                            <TableCell>
                              ({cif.brandingAssets?.logo ? ' ✓ ' : '   '}) Logo, ({cif.brandingAssets?.color ? ' ✓ ' : '   '}) Warna, ({cif.brandingAssets?.officialFont ? ' ✓ ' : '   '}) Font Resmi, ({cif.brandingAssets?.others ? ' ✓ ' : '   '}) Lainnya {cif.brandingAssets?.others ? `: ${cif.brandingAssets.others}` : '.....'}
                            </TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700 }}>Gaya Visual (Style/Vibe)</TableCell>
                            <TableCell>
                              ({vsObj.modern ? ' ✓ ' : '   '}) Modern/Minimalis, ({vsObj.professional ? ' ✓ ' : '   '}) Profesional/Korporasi, ({vsObj.elegant ? ' ✓ ' : '   '}) Elegant/Mewah, ({vsObj.others ? ' ✓ ' : '   '}) Lainnya {vsObj.others ? `: ${vsObj.others}` : '....'}
                            </TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700, verticalAlign: 'top', pt: 0.6 }}>Referensi Website (menyukai)</TableCell>
                            <TableCell>
                              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.3 }}>
                                <Typography variant="caption" sx={{ fontSize: '0.85rem', lineHeight: 1.3 }}>(1) {cif.referenceWebsites?.[0] || '....................................................................................'}</Typography>
                                <Typography variant="caption" sx={{ fontSize: '0.85rem', lineHeight: 1.3 }}>(2) {cif.referenceWebsites?.[1] || '....................................................................................'}</Typography>
                                <Typography variant="caption" sx={{ fontSize: '0.85rem', lineHeight: 1.3 }}>(3) {cif.referenceWebsites?.[2] || '....................................................................................'}</Typography>
                              </Box>
                            </TableCell>
                          </TableRow>
                        </TableBody>
                      </Table>
                    </Box>
                  </Box>

                  {/* 5. MATERI & ASET KONTEN */}
                  <Box className="section-block" sx={{ mb: 1.5, mt: 1 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, textTransform: 'uppercase', color: '#000', mb: 0.5 }}>
                      5. MATERI & ASET KONTEN
                    </Typography>
                    <Box sx={{ border: 'none', p: 0, m: 0 }}>
                      <Table size="small" sx={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #000', margin: '0 !important', padding: '0 !important', '& .MuiTableCell-root': { pt: 0.6, pb: 0.5, px: 1.5, border: '1px solid #000', fontSize: '0.85rem', lineHeight: 1.35, verticalAlign: 'middle' } }}>
                        <TableHead>
                          <TableRow sx={{ bgcolor: headerYellow }}>
                            <TableCell sx={{ fontWeight: 800, width: '32%', color: '#000' }}>Kategori</TableCell>
                            <TableCell sx={{ fontWeight: 800, color: '#000' }}>Penanggung Jawab / Catatan</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700 }}>Ketersediaan Konten</TableCell>
                            <TableCell>
                              ({cif.contentAvailability?.general === 'Tersedia' ? ' ✓ ' : '   '}) Tersedia, ({cif.contentAvailability?.general === 'Tidak Tersedia' ? ' ✓ ' : '   '}) Tidak Tersedia, ({cif.contentAvailability?.general === 'Disediakan Developer' ? ' ✓ ' : '   '}) Disediakan Developer
                            </TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700 }}>Teks/Copywriting</TableCell>
                            <TableCell>
                              ({cif.contentAvailability?.copywriting === 'Tersedia' ? ' ✓ ' : '   '}) Tersedia, ({cif.contentAvailability?.copywriting === 'Tidak Tersedia' ? ' ✓ ' : '   '}) Tidak Tersedia, ({cif.contentAvailability?.copywriting === 'Disediakan Developer' ? ' ✓ ' : '   '}) Disediakan Developer
                            </TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700 }}>Gambar/Foto/Produk</TableCell>
                            <TableCell>
                              ({cif.contentAvailability?.images === 'Tersedia' ? ' ✓ ' : '   '}) Tersedia, ({cif.contentAvailability?.images === 'Tidak Tersedia' ? ' ✓ ' : '   '}) Tidak Tersedia, ({cif.contentAvailability?.images === 'Disediakan Developer' ? ' ✓ ' : '   '}) Disediakan Developer
                            </TableCell>
                          </TableRow>
                        </TableBody>
                      </Table>
                    </Box>
                  </Box>

                  {/* 6. ESTIMASI WAKTU, ANGGARAN & PERSETUJUAN */}
                  <Box className="section-block" sx={{ mb: 1.5, mt: 1 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, textTransform: 'uppercase', color: '#000', mb: 0.5 }}>
                      6. ESTIMASI WAKTU, ANGGARAN & PERSETUJUAN
                    </Typography>
                    <Box sx={{ border: 'none', p: 0, m: 0 }}>
                      <Table size="small" sx={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #000', margin: '0 !important', padding: '0 !important', '& .MuiTableCell-root': { pt: 0.6, pb: 0.5, px: 1.5, border: '1px solid #000', fontSize: '0.85rem', lineHeight: 1.35, verticalAlign: 'middle' } }}>
                        <TableHead>
                          <TableRow sx={{ bgcolor: headerYellow }}>
                            <TableCell sx={{ fontWeight: 800, width: '32%', color: '#000' }}>Kategori</TableCell>
                            <TableCell sx={{ fontWeight: 800, color: '#000' }}>Penanggung Jawab / Catatan</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700 }}>Estimasi Biaya Proyek</TableCell>
                            <TableCell>
                              Tier: {cif.tier || '....'} {cif.additionalCosts ? `/ Biaya Tambahan: Rp ${cif.additionalCosts.toLocaleString('id-ID')}` : '/ Biaya Tambahan: Rp 0'} (Total: Rp {cif.estimatedBudget?.toLocaleString('id-ID') || 0})
                            </TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700 }}>Skema Pembayaran</TableCell>
                            <TableCell>
                              DP( {cif.paymentScheme?.dpPercent ?? 30}% ), Mid Project ( {cif.paymentScheme?.midPercent ?? 30}% ), Pelunasan( {cif.paymentScheme?.finalPercent ?? 40}% )
                            </TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700 }}>Target Selesai (Launch Date)</TableCell>
                            <TableCell>Tanggal: {cif.targetLaunchDate || '-'}</TableCell>
                          </TableRow>
                        </TableBody>
                      </Table>
                    </Box>
                  </Box>

                  {/* 7. CATATAN TAMBAHAN & PERSETUJUAN */}
                  <Box className="section-block" sx={{ mb: 1.5, mt: 1 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, textTransform: 'uppercase', color: '#000', mb: 0.5 }}>
                      7. CATATAN TAMBAHAN & PERSETUJUAN
                    </Typography>
                    <Box sx={{ border: 'none', p: 0, m: 0 }}>
                      <Table size="small" sx={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #000', margin: '0 !important', padding: '0 !important', '& .MuiTableCell-root': { pt: 0.6, pb: 0.5, px: 1.5, border: '1px solid #000', fontSize: '0.85rem', lineHeight: 1.35, verticalAlign: 'middle' } }}>
                        <TableHead>
                          <TableRow sx={{ bgcolor: headerGreen }}>
                            <TableCell sx={{ fontWeight: 800, width: '32%', color: '#000' }}>Prihal</TableCell>
                            <TableCell sx={{ fontWeight: 800, color: '#000' }}>Catatan</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {cif.additionalNotesTable && cif.additionalNotesTable.length > 0 ? (
                            cif.additionalNotesTable.map((row, idx) => (
                              <TableRow key={idx}>
                                <TableCell sx={{ fontWeight: 700 }}>{row.prihal || '-'}</TableCell>
                                <TableCell>{row.catatan || '-'}</TableCell>
                              </TableRow>
                            ))
                          ) : (
                            <TableRow>
                              <TableCell sx={{ fontWeight: 700 }}>Catatan Khusus</TableCell>
                              <TableCell>{cif.additionalNotes || '-'}</TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </Box>
                  </Box>

                  {/* Signature Footer matching Formal Indonesian Official Document Standards */}
                  <DocumentSignatureFooter
                    locationCity="Subang"
                    dateStr={cif.date}
                    party1Title="Admin / Sales,"
                    party1Sub="ATASILABS"
                    party1Name={cif.adminName || 'Cecep Fahmidin'}
                    party1Role="Admin / Sales Lead"
                    party1Sig={cif.party1Signature}
                    onSignParty1Cb={onSignParty1}
                    isSingleSigner={true}
                  />
                </Box>
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <td style={{ padding: 0, margin: 0, border: 'none', background: 'transparent', height: '2.2cm' }}>
                <div className="footer-space" style={{ height: '3.5cm' }}></div>
              </td>
            </tr>
          </tfoot>
        </table>
      </Paper>
    );
  }

  // Render Requirement Specification Document (RSD)
  if (type === 'RSD') {
    const rsd = data as RSDData;
    const headerYellow = '#f1ab00';
    const headerGreen = '#a8d08d';

    return (
      <Paper
        elevation={0}
        className="printable-document"
        sx={{
          p: 0,
          borderRadius: 3,
          border: '1px solid rgba(0,0,0,0.12)',
          bgcolor: '#FFFFFF',
          color: '#0f172a',
          fontFamily: 'Inter, Arial, sans-serif',
          boxShadow: '0 4px 24px rgba(0,0,0,0.15)',
          position: 'relative',
          overflow: 'hidden',
          width: '100%',
          maxWidth: '100%',
          boxSizing: 'border-box',
          '& .MuiTypography-root': { color: 'inherit' },
          '& .MuiTypography-colorTextSecondary': { color: '#475569 !important' },
          '& .MuiTableCell-root': { color: '#0f172a' },
        }}
      >
        {/* Full-bleed Background Header SVG Banner (public/header.svg) - Rapat Ke Paling Atas (top: 0) */}
        <Box
          className="repeat-page-header-bg"
          sx={{
            width: '100%',
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            zIndex: 0,
            pointerEvents: 'none',
          }}
        >
          <Box
            component="img"
            src="/header.svg"
            alt="Header Background Atasilabs"
            sx={{
              width: '100%',
              height: 'auto',
              display: 'block',
            }}
          />
        </Box>

        {/* Full-bleed Background Footer SVG Banner (public/footer.svg) - Rapat Ke Paling Bawah (bottom: 0) */}
        <Box
          className="repeat-page-footer-bg"
          sx={{
            width: '100%',
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            zIndex: 0,
            pointerEvents: 'none',
          }}
        >
          <Box
            component="img"
            src="/footer.svg"
            alt="Footer Background Atasilabs"
            sx={{
              width: '100%',
              height: 'auto',
              position: 'absolute',
              bottom: 0,
              left: 0,
              display: 'block',
            }}
          />
        </Box>

        {/* Multi-Page Print Layout Table Container (Menjamin Header & Footer Spacing Berulang di Setiap Laman Cetak) */}
        <table className="print-layout-table" style={{ width: '100%', borderCollapse: 'collapse', border: 'none', margin: 0, padding: 0 }}>
          <thead>
            <tr>
              <th style={{ padding: 0, margin: 0, border: 'none', background: 'transparent', height: '4.0cm' }}>
                <div className="header-space" style={{ height: '4.0cm' }}></div>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={{ padding: 0, margin: 0, border: 'none', background: 'transparent' }}>
                {/* Document Content Body */}
                <Box
                  className="doc-content-body"
                  sx={{
                    position: 'relative',
                    zIndex: 1,
                    px: { xs: 2, sm: '1cm' },
                    pb: 1,
                  }}
                >
                  {/* Top Document Header Title & Metadata Table */}
                  <Box sx={{ width: '100%', display: 'block', mb: 2, clear: 'both' }}>
                    {/* 1. Judul Requirement Specification Document (RSD) Align Center (Baris 1 - Full Width) */}
                    <Box
                      className="doc-title-block"
                      sx={{
                        width: '100%',
                        display: 'block',
                        textAlign: 'center',
                        clear: 'both',
                        '@media screen': {
                          mt: { xs: 1, sm: '2cm' },
                          mb: { xs: 1.5, sm: 'calc(24px + 0.5cm)' },
                        },
                        '@media print': {
                          mt: 0,
                          mb: 3,
                        },
                      }}
                    >
                      <Typography variant="h6" sx={{ fontWeight: 800, color: '#0f172a', fontSize: { xs: '1.05rem', sm: '1.35rem' }, lineHeight: 1.2, textTransform: 'uppercase', letterSpacing: { xs: '0.02em', sm: '0.05em' }, display: 'block', width: '100%', textAlign: 'center' }}>
                        REQUIREMENT SPECIFICATION DOCUMENT (RSD)
                      </Typography>
                    </Box>

                    {/* 2. Metadata Table Rata Kanan (Baris 2 - Di Bawah Judul dengan Jarak Jelas) */}
                    <Box className="doc-metadata-container" sx={{ width: '100%', display: 'flex', justifyContent: { xs: 'stretch', sm: 'flex-end' }, alignItems: 'center', mt: { xs: 1, sm: 2 }, mb: { xs: 1.5, sm: 2 }, clear: 'both' }}>
                      <TableContainer component={Box} sx={{ border: '1px solid #000', borderRadius: 0, display: 'inline-block', bgcolor: 'transparent', width: { xs: '100%', sm: 'auto' }, maxWidth: { xs: '100%', sm: '320px' } }}>
                        <Table size="small" sx={{ width: '100%', '& .MuiTableCell-root': { py: 0.15, px: 0.8, fontSize: '0.68rem', lineHeight: 1.25, border: '1px solid #000', textAlign: 'left' } }}>
                          <TableBody>
                            <TableRow>
                              <TableCell sx={{ fontWeight: 700, bgcolor: 'transparent', width: '40%', py: 0.15, px: 0.8 }}>Kode RSD</TableCell>
                              <TableCell sx={{ py: 0.15, px: 0.8 }}>: {rsd.docCode || '-'}</TableCell>
                            </TableRow>
                            <TableRow>
                              <TableCell sx={{ fontWeight: 700, bgcolor: 'transparent', py: 0.15, px: 0.8 }}>Tanggal Terbit</TableCell>
                              <TableCell sx={{ py: 0.15, px: 0.8 }}>: {rsd.issueDate || '-'}</TableCell>
                            </TableRow>
                            <TableRow>
                              <TableCell sx={{ fontWeight: 700, bgcolor: 'transparent', py: 0.15, px: 0.8 }}>Disusun Oleh</TableCell>
                              <TableCell sx={{ py: 0.15, px: 0.8 }}>: {rsd.authorITLead || 'Cecep Fahmidin (IT Lead)'}</TableCell>
                            </TableRow>
                          </TableBody>
                        </Table>
                      </TableContainer>
                    </Box>
                  </Box>

                  {/* RINGKASAN EKSEKUTIF */}
                  <Box sx={{ mb: 2.5 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#000', mb: 0.5 }}>
                      RINGKASAN EKSEKUTIF
                    </Typography>
                    <Typography variant="body2" sx={{ color: '#334155', fontSize: '0.85rem', lineHeight: 1.5 }}>
                      Dokumen ini disusun oleh tim IT Lead / System Architect untuk mendokumentasikan spesifikasi teknis, arsitektur sistem, ruang lingkup pekerjaan (scope), serta fitur fungsional proyek pengembangan website/produk digital berdasarkan kebutuhan klien.
                    </Typography>
                  </Box>

                  {/* 1. INFORMASI UMUM PROYEK & KLIEN */}
                  <Box sx={{ mb: 2.5 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, textTransform: 'uppercase', color: '#000', mb: 0.5 }}>
                      1. INFORMASI UMUM PROYEK & KLIEN
                    </Typography>
                    <Box sx={{ border: 'none', p: 0, m: 0 }}>
                      <Table size="small" sx={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #000', margin: '0 !important', padding: '0 !important', '& .MuiTableCell-root': { pt: 0.6, pb: 0.5, px: 1.5, border: '1px solid #000', fontSize: '0.85rem', lineHeight: 1.35, verticalAlign: 'middle' } }}>
                        <TableBody>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700, width: '32%', bgcolor: '#ffffff' }}>Nama Klien / Perusahaan</TableCell>
                            <TableCell>{rsd.clientName || '-'}</TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700, bgcolor: '#ffffff' }}>Penanggung Jawab (PIC)*</TableCell>
                            <TableCell>{rsd.clientPic || (rsd.clientName ? `${rsd.clientName} (PIC Utama)` : '-')}</TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700, bgcolor: '#ffffff' }}>Kontak (Email / Whatsapp)</TableCell>
                            <TableCell>{rsd.clientContact || rsd.emailPass || '-'}</TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700, bgcolor: '#ffffff' }}>Domain / Tempat Pengujian</TableCell>
                            <TableCell>{rsd.domain || '-'}</TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700, bgcolor: '#ffffff' }}>Tim Developer / IT Lead</TableCell>
                            <TableCell>{rsd.authorITLead || rsd.freelancerName || 'Cecep Fahmidin (IT Lead Atasilabs)'}</TableCell>
                          </TableRow>
                        </TableBody>
                      </Table>
                    </Box>
                  </Box>

                  {/* 2. LATAR BELAKANG & TUJUAN PROYEK */}
                  <Box sx={{ mb: 2.5 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, textTransform: 'uppercase', color: '#000', mb: 0.5 }}>
                      2. LATAR BELAKANG & TUJUAN PROYEK
                    </Typography>
                    <Box sx={{ border: 'none', p: 0, m: 0 }}>
                      <Table size="small" sx={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #000', margin: '0 !important', padding: '0 !important', '& .MuiTableCell-root': { border: '1px solid #000', fontSize: '0.85rem', lineHeight: 1.35 } }}>
                        <TableBody>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700, bgcolor: headerGreen, color: '#000', pt: 0.6, pb: 0.5, px: 1.5 }}>
                              Konteks Bisnis Klien (Background)
                            </TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell sx={{ pt: 0.6, pb: 0.5, px: 1.5, verticalAlign: 'middle' }}>
                              {rsd.businessContext || '-'}
                            </TableCell>
                          </TableRow>

                          <TableRow>
                            <TableCell sx={{ fontWeight: 700, bgcolor: headerGreen, color: '#000', pt: 0.6, pb: 0.5, px: 1.5 }}>
                              Penyelesaian Kebutuhan (Solution Summary)
                            </TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell sx={{ pt: 0.6, pb: 0.5, px: 1.5, verticalAlign: 'middle' }}>
                              {rsd.solutionSummary || '-'}
                            </TableCell>
                          </TableRow>

                          <TableRow>
                            <TableCell sx={{ fontWeight: 700, bgcolor: headerGreen, color: '#000', pt: 0.6, pb: 0.5, px: 1.5 }}>
                              Target Utama Proyek (Primary Goals)
                            </TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell sx={{ pt: 0.6, pb: 0.5, px: 1.5, verticalAlign: 'middle' }}>
                              {rsd.projectGoals || '-'}
                            </TableCell>
                          </TableRow>
                        </TableBody>
                      </Table>
                    </Box>
                  </Box>

                  {/* 3. RUANG LINGKUP PEKERJAAN (SCOPE OF WORK) */}
                  <Box sx={{ mb: 2.5 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, textTransform: 'uppercase', color: '#000', mb: 0.5 }}>
                      3. RUANG LINGKUP PEKERJAAN (SCOPE OF WORK)
                    </Typography>
                    <Box sx={{ border: 'none', p: 0, m: 0 }}>
                      <Table size="small" sx={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #000', margin: '0 !important', padding: '0 !important', '& .MuiTableCell-root': { pt: 0.6, pb: 0.5, px: 1.5, border: '1px solid #000', fontSize: '0.85rem', lineHeight: 1.35, verticalAlign: 'middle' } }}>
                        <TableHead>
                          <TableRow sx={{ bgcolor: headerYellow }}>
                            <TableCell sx={{ fontWeight: 800, width: '32%', color: '#000' }}>Kategori</TableCell>
                            <TableCell sx={{ fontWeight: 800, color: '#000' }}>Rincian Spesifikasi Scope</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700 }}>Dalam Scope (In-Scope)</TableCell>
                            <TableCell>{rsd.inScope || '-'}</TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700 }}>Luar Scope (Out-of-Scope)</TableCell>
                            <TableCell>{rsd.outOfScope || '-'}</TableCell>
                          </TableRow>
                        </TableBody>
                      </Table>
                    </Box>
                  </Box>

                  {/* 4. ARSITEKTUR TEKNOLOGI & STACK */}
                  <Box sx={{ mb: 2.5 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, textTransform: 'uppercase', color: '#000', mb: 0.5 }}>
                      4. ARSITEKTUR TEKNOLOGI & STACK
                    </Typography>
                    <Box sx={{ border: 'none', p: 0, m: 0 }}>
                      <Table size="small" sx={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #000', margin: '0 !important', padding: '0 !important', '& .MuiTableCell-root': { pt: 0.6, pb: 0.5, px: 1.5, border: '1px solid #000', fontSize: '0.85rem', lineHeight: 1.35, verticalAlign: 'middle' } }}>
                        <TableHead>
                          <TableRow sx={{ bgcolor: headerYellow }}>
                            <TableCell sx={{ fontWeight: 800, width: '22%', color: '#000' }}>Komponen</TableCell>
                            <TableCell sx={{ fontWeight: 800, width: '28%', color: '#000' }}>Teknologi & Framework</TableCell>
                            <TableCell sx={{ fontWeight: 800, width: '20%', color: '#000' }}>Versi / Spesifikasi</TableCell>
                            <TableCell sx={{ fontWeight: 800, color: '#000' }}>Alasan Pemilihan</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {rsd.techStack && rsd.techStack.length > 0 ? (
                            rsd.techStack.map((stack, idx) => (
                              <TableRow key={idx}>
                                <TableCell sx={{ fontWeight: 700 }}>{stack.component || '-'}</TableCell>
                                <TableCell sx={{ fontWeight: 600, color: '#0f172a' }}>{stack.techFramework || '-'}</TableCell>
                                <TableCell>{stack.versionSpec || '-'}</TableCell>
                                <TableCell>{stack.reason || '-'}</TableCell>
                              </TableRow>
                            ))
                          ) : (
                            <TableRow>
                              <TableCell colSpan={4} align="center" sx={{ fontStyle: 'italic', color: '#64748b' }}>
                                Belum ada spesifikasi tech stack yang ditambahkan
                              </TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </Box>
                  </Box>

                  {/* 5. SPESIFIKASI FITUR FUNGSIONAL (ATL-xxx) */}
                  <Box sx={{ mb: 2.5 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, textTransform: 'uppercase', color: '#000', mb: 0.5 }}>
                      5. SPESIFIKASI FITUR FUNGSIONAL (ATL-xxx)
                    </Typography>
                    <Box sx={{ border: 'none', p: 0, m: 0 }}>
                      <Table size="small" sx={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #000', margin: '0 !important', padding: '0 !important', '& .MuiTableCell-root': { pt: 0.6, pb: 0.5, px: 1.5, border: '1px solid #000', fontSize: '0.85rem', lineHeight: 1.35, verticalAlign: 'middle' } }}>
                        <TableHead>
                          <TableRow sx={{ bgcolor: headerYellow }}>
                            <TableCell sx={{ fontWeight: 800, width: '15%', color: '#000' }}>ID Fitur</TableCell>
                            <TableCell sx={{ fontWeight: 800, width: '22%', color: '#000' }}>Modul / Area</TableCell>
                            <TableCell sx={{ fontWeight: 800, color: '#000' }}>Nama Fitur & Deskripsi</TableCell>
                            <TableCell sx={{ fontWeight: 800, width: '18%', color: '#000' }}>Hak Akses (Role)</TableCell>
                            <TableCell sx={{ fontWeight: 800, width: '15%', color: '#000' }}>Prioritas</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {rsd.functionalFeatures && rsd.functionalFeatures.length > 0 ? (
                            rsd.functionalFeatures.map((feat) => (
                              <TableRow key={feat.id || feat.featureCode}>
                                <TableCell sx={{ fontWeight: 700, color: '#0f172a' }}>{feat.featureCode || '-'}</TableCell>
                                <TableCell sx={{ fontWeight: 600 }}>{feat.moduleArea || '-'}</TableCell>
                                <TableCell>{feat.nameAndDesc || '-'}</TableCell>
                                <TableCell>{feat.roleAccess || '-'}</TableCell>
                                <TableCell sx={{ fontWeight: 700 }}>
                                  {feat.priority || 'High'}
                                </TableCell>
                              </TableRow>
                            ))
                          ) : (
                            <TableRow>
                              <TableCell colSpan={5} align="center" sx={{ fontStyle: 'italic', color: '#64748b' }}>
                                Belum ada fitur fungsional yang ditambahkan
                              </TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </Box>
                  </Box>

                  {/* 6. KEBUTUHAN NON-FUNGSIONAL (NFR) */}
                  <Box sx={{ mb: 2.5 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, textTransform: 'uppercase', color: '#000', mb: 0.5 }}>
                      6. KEBUTUHAN NON-FUNGSIONAL (NFR)
                    </Typography>
                    <Box sx={{ border: 'none', p: 0, m: 0 }}>
                      <Table size="small" sx={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #000', margin: '0 !important', padding: '0 !important', '& .MuiTableCell-root': { pt: 0.6, pb: 0.5, px: 1.5, border: '1px solid #000', fontSize: '0.85rem', lineHeight: 1.35, verticalAlign: 'middle' } }}>
                        <TableHead>
                          <TableRow sx={{ bgcolor: headerYellow }}>
                            <TableCell sx={{ fontWeight: 800, width: '32%', color: '#000' }}>Kategori NFR</TableCell>
                            <TableCell sx={{ fontWeight: 800, color: '#000' }}>Kriteria Performa & Keamanan</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700 }}>Keamanan (Security)</TableCell>
                            <TableCell>{rsd.nonFunctional?.security || 'Enkripsi HTTPS & Supabase RLS Policies'}</TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700 }}>Performa (Performance)</TableCell>
                            <TableCell>{rsd.nonFunctional?.performance || 'Waktu respon API ≤ 2 detik, load time halaman ≤ 3 detik'}</TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700 }}>Ketersediaan (Availability)</TableCell>
                            <TableCell>{rsd.nonFunctional?.availability || 'Target uptime server minimal 99.5%'}</TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700 }}>Kompatibilitas (Compatibility)</TableCell>
                            <TableCell>{rsd.nonFunctional?.compatibility || 'Fully responsive pada Chrome, Firefox, Safari, & Edge (Mobile/Desktop)'}</TableCell>
                          </TableRow>
                        </TableBody>
                      </Table>
                    </Box>
                  </Box>

                  {/* 7. ESTIMASI TAHAPAN PENGERJAAN (SPRINT MILESTONE) */}
                  <Box sx={{ mb: 2.5 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, textTransform: 'uppercase', color: '#000', mb: 0.5 }}>
                      7. ESTIMASI TAHAPAN PENGERJAAN (SPRINT MILESTONE)
                    </Typography>
                    <Box sx={{ border: 'none', p: 0, m: 0 }}>
                      <Table size="small" sx={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #000', margin: '0 !important', padding: '0 !important', '& .MuiTableCell-root': { pt: 0.6, pb: 0.5, px: 1.5, border: '1px solid #000', fontSize: '0.85rem', lineHeight: 1.35, verticalAlign: 'middle' } }}>
                        <TableHead>
                          <TableRow sx={{ bgcolor: headerGreen }}>
                            <TableCell sx={{ fontWeight: 800, width: '25%', color: '#000' }}>Tahapan / Sprints</TableCell>
                            <TableCell sx={{ fontWeight: 800, color: '#000' }}>Pekerjaan / Output</TableCell>
                            <TableCell sx={{ fontWeight: 800, width: '20%', color: '#000' }}>Estimasi Durasi</TableCell>
                            <TableCell sx={{ fontWeight: 800, width: '22%', color: '#000' }}>Target Deadline</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {rsd.milestones && rsd.milestones.length > 0 ? (
                            rsd.milestones.map((ms, idx) => (
                              <TableRow key={idx}>
                                <TableCell sx={{ fontWeight: 700 }}>{ms.name || `Milestone ${idx + 1}`}</TableCell>
                                <TableCell>{ms.scope || '-'}</TableCell>
                                <TableCell>{ms.durationDays ? `${ms.durationDays} Hari` : '-'}</TableCell>
                                <TableCell>Tanggal: {ms.targetDate || '-'}</TableCell>
                              </TableRow>
                            ))
                          ) : (
                            <>
                              <TableRow>
                                <TableCell sx={{ fontWeight: 700 }}>Sprints 1</TableCell>
                                <TableCell>Discovery & Setup Baseline Database Schema</TableCell>
                                <TableCell>5 Hari</TableCell>
                                <TableCell>Tanggal: {rsd.issueDate || '-'}</TableCell>
                              </TableRow>
                              <TableRow>
                                <TableCell sx={{ fontWeight: 700 }}>Sprints 2</TableCell>
                                <TableCell>Development Frontend Layout & Component UI</TableCell>
                                <TableCell>7 Hari</TableCell>
                                <TableCell>Tanggal: {rsd.issueDate || '-'}</TableCell>
                              </TableRow>
                              <TableRow>
                                <TableCell sx={{ fontWeight: 700 }}>Sprints 3</TableCell>
                                <TableCell>Backend API Integration & Auth RLS Policies</TableCell>
                                <TableCell>10 Hari</TableCell>
                                <TableCell>Tanggal: {rsd.issueDate || '-'}</TableCell>
                              </TableRow>
                              <TableRow>
                                <TableCell sx={{ fontWeight: 700 }}>Sprints 4</TableCell>
                                <TableCell>QA Testing, Security Audit & Final Deployment</TableCell>
                                <TableCell>5 Hari</TableCell>
                                <TableCell>Tanggal: {rsd.issueDate || '-'}</TableCell>
                              </TableRow>
                            </>
                          )}
                        </TableBody>
                      </Table>
                    </Box>
                  </Box>

                  {/* Signature Footer matching Formal Indonesian Official Document Standards */}
                  <DocumentSignatureFooter
                    locationCity="Subang"
                    dateStr={rsd.issueDate}
                    party1Title="Disusun oleh,"
                    party1Sub="ATASILABS"
                    party1Name={rsd.authorITLead || 'Cecep Fahmidin'}
                    party1Role="IT Lead / Software Architect"
                    party1Sig={rsd.party1Signature}
                    onSignParty1Cb={onSignParty1}
                    isSingleSigner={true}
                  />
                </Box>
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <td style={{ padding: 0, margin: 0, border: 'none', background: 'transparent', height: '2.2cm' }}>
                <div className="footer-space" style={{ height: '3.5cm' }}></div>
              </td>
            </tr>
          </tfoot>
        </table>
      </Paper>
    );
  }

  // Render MoU Contract
  if (type === 'MOU') {
    const mou = data as MoUData;
    const party1Name = mou.party1Signature?.auditTrail?.signedBy || mou.atasilabsPic || 'Perwakilan Atasilabs';
    const party1Role = mou.party1Signature?.auditTrail?.signerRole || getDynamicSignerRole(party1Name, mou.atasilabsRole || 'Founder & CEO Atasilabs');
    const party2Name = mou.party2Signature?.auditTrail?.signedBy || mou.clientPic || 'PIC Klien';
    const party2Role = mou.party2Signature?.auditTrail?.signerRole || getDynamicSignerRole(party2Name, mou.clientRole || 'Direktur / Penanggung Jawab Klien');

    const isTier1_2 =
      mou.tierCategory === 'Tier 1-2' ||
      (!mou.tierCategory && (!mou.paymentScheme?.midPercent || mou.paymentScheme?.midPercent === 0));
    const totalInv = Number(mou.totalInvestment) || 0;
    const dpNominal = isTier1_2 ? Math.round(totalInv * 0.5) : Math.round(totalInv * 0.3);
    const midNominal = isTier1_2 ? 0 : Math.round(totalInv * 0.3);
    const finalNominal = isTier1_2 ? totalInv - dpNominal : totalInv - dpNominal - midNominal;
    const copySummary = `[MEMORANDUM OF UNDERSTANDING (MoU)]\nNomor: ${mou.docNumber}\nPihak 1: ATASILABS (${party1Name} - ${party1Role})\nPihak 2: ${mou.clientCompany} (${party2Name} - ${party2Role})\nTier: ${mou.tierCategory}\nTotal Investasi: Rp ${mou.totalInvestment?.toLocaleString('id-ID')} (${mou.totalInvestmentTerbilang})\nBank: ${mou.bankAccount?.bankName} - ${mou.bankAccount?.accountNumber} a.n. ${mou.bankAccount?.accountHolder}`;

    return (
      <Paper
        elevation={0}
        className="printable-document"
        sx={{
          p: 0,
          borderRadius: 3,
          border: '1px solid rgba(0,0,0,0.12)',
          bgcolor: '#FFFFFF',
          color: '#0f172a',
          fontFamily: 'Inter, Arial, sans-serif',
          boxShadow: '0 4px 24px rgba(0,0,0,0.15)',
          position: 'relative',
          overflow: 'hidden',
          width: '100%',
          maxWidth: '100%',
          boxSizing: 'border-box',
          '& .MuiTypography-root': { color: 'inherit' },
          '& .MuiTypography-colorTextSecondary': { color: '#475569 !important' },
          '& .MuiTableCell-root': { color: '#0f172a' },
        }}
      >
        {/* Full-bleed Background Header SVG Banner */}
        <Box
          className="repeat-page-header-bg"
          sx={{
            width: '100%',
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            zIndex: 0,
            pointerEvents: 'none',
          }}
        >
          <Box
            component="img"
            src="/header.svg"
            alt="Header Background Atasilabs"
            sx={{
              width: '100%',
              height: 'auto',
              display: 'block',
            }}
          />
        </Box>

        {/* Full-bleed Background Footer SVG Banner */}
        <Box
          className="repeat-page-footer-bg"
          sx={{
            width: '100%',
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            zIndex: 0,
            pointerEvents: 'none',
          }}
        >
          <Box
            component="img"
            src="/footer.svg"
            alt="Footer Background Atasilabs"
            sx={{
              width: '100%',
              height: 'auto',
              position: 'absolute',
              bottom: 0,
              left: 0,
              display: 'block',
            }}
          />
        </Box>

        {/* Multi-Page Print Layout Table Container */}
        <table className="print-layout-table" style={{ width: '100%', borderCollapse: 'collapse', border: 'none', margin: 0, padding: 0 }}>
          <thead>
            <tr>
              <th style={{ padding: 0, margin: 0, border: 'none', background: 'transparent', height: '4.0cm' }}>
                <div className="header-space" style={{ height: '4.0cm' }}></div>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={{ padding: 0, margin: 0, border: 'none', background: 'transparent' }}>
                {/* Document Content Body */}
                <Box
                  className="doc-content-body"
                  sx={{
                    position: 'relative',
                    zIndex: 1,
                    px: { xs: 2, sm: '1cm' },
                    pb: 1,
                  }}
                >
                  {/* Top Document Header Title & Metadata Table */}
                  <Box sx={{ width: '100%', display: 'block', mb: 2, clear: 'both' }}>
                    {/* 1. Judul MoU Align Center */}
                    <Box
                      className="doc-title-block"
                      sx={{
                        width: '100%',
                        display: 'block',
                        textAlign: 'center',
                        clear: 'both',
                        '@media screen': {
                          mt: { xs: 1, sm: '2cm' },
                          mb: { xs: 1.5, sm: 'calc(8px + 0.5cm)' },
                        },
                        '@media print': {
                          mt: 0,
                          mb: 1,
                        },
                      }}
                    >
                      <Typography variant="h6" sx={{ fontWeight: 800, color: '#0f172a', fontSize: { xs: '1.05rem', sm: '1.35rem' }, lineHeight: 1.2, textTransform: 'uppercase', letterSpacing: { xs: '0.02em', sm: '0.05em' }, display: 'block', width: '100%', textAlign: 'center' }}>
                        MEMORANDUM OF UNDERSTANDING (MoU)
                      </Typography>
                      <Typography variant="caption" sx={{ fontWeight: 700, color: '#334155', display: 'block', mt: 0.5, letterSpacing: '0.02em' }}>
                        KERJASAMA PEMBUATAN WEBSITE DAN PENGEMBANGAN DIGITAL
                      </Typography>
                    </Box>

                    {/* 2. Metadata Table Rata Kanan */}
                    <Box className="doc-metadata-container" sx={{ width: '100%', display: 'flex', justifyContent: { xs: 'stretch', sm: 'flex-end' }, alignItems: 'center', mt: { xs: 1, sm: 2 }, mb: { xs: 1.5, sm: 2 }, clear: 'both' }}>
                      <TableContainer component={Box} sx={{ border: '1px solid #000', borderRadius: 0, display: 'inline-block', bgcolor: 'transparent', width: { xs: '100%', sm: 'auto' }, maxWidth: { xs: '100%', sm: '340px' } }}>
                        <Table size="small" sx={{ width: '100%', '& .MuiTableCell-root': { py: 0.15, px: 0.8, fontSize: '0.68rem', lineHeight: 1.25, border: '1px solid #000', textAlign: 'left' } }}>
                          <TableBody>
                            <TableRow>
                              <TableCell sx={{ fontWeight: 700, bgcolor: 'transparent', width: '35%', py: 0.15, px: 0.8 }}>Nomor MoU</TableCell>
                              <TableCell sx={{ py: 0.15, px: 0.8 }}>: {mou.docNumber || '..../MoU/ATL/..../202...'}</TableCell>
                            </TableRow>
                            <TableRow>
                              <TableCell sx={{ fontWeight: 700, bgcolor: 'transparent', py: 0.15, px: 0.8 }}>Tanggal</TableCell>
                              <TableCell sx={{ py: 0.15, px: 0.8 }}>: {mou.date || '-'}</TableCell>
                            </TableRow>
                          </TableBody>
                        </Table>
                      </TableContainer>
                    </Box>
                  </Box>



                  {/* Pembukaan Dokumen MoU */}
                  <Typography variant="body2" sx={{ color: '#334155', mb: 1.5, lineHeight: 1.6 }}>
                    Pada hari ini, <strong>{parseIndonesianDateParts(mou.date).dayName || mou.dayName || '.....'}</strong>, Tanggal <strong>{mou.date}</strong>, telah terjadi kesepakatan kerjasama, diantara:
                  </Typography>

                  <Box sx={{ mb: 2 }}>
                    <DocListItem num="1." level={1}>
                      <strong>ATASILABS</strong>, sebuah entitas penyedia layanan pengembangan teknologi dan produk digital, berkedudukan di Subang, Jawa Barat, dalam hal ini diwakili oleh <strong>{party1Name}</strong> selaku <strong>{party1Role}</strong> yang selanjutnya disebut sebagai <strong>PIHAK PERTAMA</strong>.
                    </DocListItem>
                    <DocListItem num="2." level={1}>
                      <strong>{mou.clientCompany || '(Nama Perusahaan/Klien)'}</strong>, berkedudukan di {mou.clientAddress || '(Alamat Klien)'}, dalam hal ini diwakili oleh <strong>{party2Name}</strong> selaku <strong>{party2Role}</strong>, yang selanjutnya disebut sebagai <strong>PIHAK KEDUA</strong>.
                    </DocListItem>
                  </Box>

                  <Typography variant="body2" sx={{ mb: 1.5, lineHeight: 1.6 }}>
                    PIHAK PERTAMA dan PIHAK KEDUA secara Bersama – sama selanjutnya disebut sebagai <strong>“PARA PIHAK”</strong>. PARA PIHAK terlebih dahulu menerangkan hal-hal berikut:
                  </Typography>
                  <Box sx={{ mb: 2 }}>
                    <DocListItem num="•" level={1}>
                      Bahwa PIHAK PERTAMA adalah pihak yang memiliki keahlian, pengalaman dan sumberdaya dalam pengembangan website, aplikasi serta produk digital.
                    </DocListItem>
                    <DocListItem num="•" level={1}>
                      Bahwa PIHAK KEDUA membutuhkan jasa dan layanan pengembangan website untuk menunjang kegiatan operasional dan/atau bisnis PIHAK KEDUA.
                    </DocListItem>
                  </Box>

                  <Typography variant="body2" sx={{ mb: 2.5, lineHeight: 1.6 }}>
                    Berdasarkan pertimbangan tersebut di atas, PARA PIHAK sepakat untuk membuat dan menyepakati Memorandum of Understanding (MoU) dengan ketentuan dan syarat sebagai berikut:
                  </Typography>

                  {/* PASAL 1 */}
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#000', textTransform: 'uppercase', mb: 0.8 }}>
                      PASAL 1: RUANG LINGKUP PEKERJAAN
                    </Typography>
                    <Typography variant="body2" sx={{ lineHeight: 1.6, mb: 1 }}>
                      PIHAK PERTAMA sepakat untuk menyediakan jasa pengembangan website kepada PIHAK KEDUA yang termasuk dalam kategori <strong>{mou.tierCategory}</strong> mencakup rincian pekerjaan sebagai berikut:
                    </Typography>
                    <DocListItem num="1." level={2}>Perancangan, pengembangan dan integrasi database</DocListItem>
                    <DocListItem num="2." level={2}>Pengujian sistem (testing & quality assurance) sebelum peluncuran</DocListItem>
                    <DocListItem num="3." level={2}>Pelatihan singkat (user training) pengelolaan admin website</DocListItem>
                  </Box>

                  {/* PASAL 2 */}
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#000', textTransform: 'uppercase', mb: 0.8 }}>
                      PASAL 2: SPESIFIKASI DAN JADWAL PEKERJAAN
                    </Typography>
                    <DocListItem num="1." level={1}>
                      Detail spesifikasi teknis dan batas waktu pengerjaan (timeline) diatur secara spesifik dalam dokumen lampiran/proposal penawaran yang menjadi satu kesatuan dengan MoU ini.
                    </DocListItem>
                    <DocListItem num="2." level={1}>
                      Keterlambatan penyelesaian pekerjaan yang diakibatkan karena keterlambatan dalam penyerahan data, materi konten, akses, keputusan klien atau perubahan scope dapat menjadi dasar penyesuaian waktu penyelesaian.
                    </DocListItem>
                  </Box>

                  {/* PASAL 3 */}
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#000', textTransform: 'uppercase', mb: 0.8 }}>
                      PASAL 3: BIAYA DAN SKEMA PEMBAYARAN
                    </Typography>
                    <DocListItem num="1." level={1}>
                      Total nilai investasi pekerjaan pembuatan website ini disepakati sebesar <strong>Rp {mou.totalInvestment?.toLocaleString('id-ID') || '0'} ({mou.totalInvestmentTerbilang || '-'})</strong> dengan skema pembayaran berikut:
                    </DocListItem>
                    {isTier1_2 ? (
                      <Box sx={{ my: 0.5 }}>
                        <DocListItem num="a." level={2}>
                          Pembayaran Tahap 1 (uang muka) ditetapkan 50% dari total harga yang telah disepakati sebesar <strong>Rp {dpNominal.toLocaleString('id-ID')}</strong> yang dibayarkan pada saat penandatanganan MoU ini.
                        </DocListItem>
                        <DocListItem num="b." level={2}>
                          Pembayaran Tahap 2 (pelunasan) ditetapkan 50% dari total harga yang telah disepakati sebesar <strong>Rp {finalNominal.toLocaleString('id-ID')}</strong> yang dibayarkan setelah pekerjaan selesai diuji coba dan sebelum penyerahan hak akses utama/deployment live.
                        </DocListItem>
                      </Box>
                    ) : (
                      <Box sx={{ my: 0.5 }}>
                        <DocListItem num="a." level={2}>
                          Pembayaran Tahap 1 (uang muka) ditetapkan 30% dari total harga yang telah disepakati sebesar <strong>Rp {dpNominal.toLocaleString('id-ID')}</strong> yang dibayarkan pada saat penandatanganan MoU ini.
                        </DocListItem>
                        <DocListItem num="b." level={2}>
                          Pembayaran Tahap 2 (progress development) ditetapkan 30% dari total harga yang telah disepakati sebesar <strong>Rp {midNominal.toLocaleString('id-ID')}</strong> yang dibayarkan setelah desain disetujui dan sistem memasuki tahap akhir.
                        </DocListItem>
                        <DocListItem num="c." level={2}>
                          Pembayaran Tahap 3 (pelunasan) ditetapkan 40% dari total harga yang telah disepakati sebesar <strong>Rp {finalNominal.toLocaleString('id-ID')}</strong> yang dibayarkan setelah pekerjaan selesai diuji coba dan sebelum penyerahan hak akses utama/deployment live.
                        </DocListItem>
                      </Box>
                    )}
                    <DocListItem num="2." level={1}>
                      Pembayaran oleh PIHAK KEDUA kepada PIHAK PERTAMA dilaksanakan melalui Rekening PIHAK PERTAMA, sebagai berikut:
                    </DocListItem>
                    <Paper variant="outlined" sx={{ p: 1.5, mx: 2, my: 1, bgcolor: 'transparent', borderColor: '#000000', textAlign: 'center' }}>
                      <Typography variant="subtitle2" align="center" sx={{ fontWeight: 800, color: '#0f172a', textAlign: 'center' }}>
                        {mou.bankAccount?.bankName || 'Bank BRI'} &nbsp;&nbsp;|&nbsp;&nbsp; No. Rekening: {mou.bankAccount?.accountNumber || '4388-01-0000-25-56-7'} &nbsp;&nbsp;|&nbsp;&nbsp; a.n. {mou.bankAccount?.accountHolder || 'PT AULIA INDOLAND GRUP'}
                      </Typography>
                    </Paper>
                    <DocListItem num="3." level={1}>
                      Pembayaran melalui transfer dianggap sah apabila dana yang bersangkutan efektif diterima oleh PIHAK PERTAMA. PIHAK KEDUA akan dibuatkan tanda terima oleh PIHAK PERTAMA yang merupakan bagian tidak terpisahkan dari perjanjian ini.
                    </DocListItem>
                  </Box>

                  {/* PASAL 4 */}
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#000', textTransform: 'uppercase', mb: 0.8 }}>
                      PASAL 4: KEWAJIBAN PARA PIHAK
                    </Typography>
                    <DocListItem num="1." level={1}>
                      <strong>Kewajiban PIHAK PERTAMA:</strong>
                      <Box sx={{ mt: 0.5 }}>
                        <DocListItem num="•" level={2}>Mengerjakan dan menyelesaikan pembuatan website sesuai dengan spesifikasi dan jadwal yang telah disepakati.</DocListItem>
                        <DocListItem num="•" level={2}>Memberikan laporan perkembangan (progress report) secara berkala kepada PIHAK KEDUA.</DocListItem>
                        <DocListItem num="•" level={2}>Memberikan garansi perbaikan bug/error selama {mou.warrantyDays || 30} (tiga puluh) hari setelah penyerahan hasil pengerjaan.</DocListItem>
                      </Box>
                    </DocListItem>
                    <DocListItem num="2." level={1}>
                      <strong>Kewajiban PIHAK KEDUA:</strong>
                      <Box sx={{ mt: 0.5 }}>
                        <DocListItem num="•" level={2}>Menyediakan data, materi konten (teks, gambar, logo, video) dan kredensial yang dibutuhkan tepat waktu.</DocListItem>
                        <DocListItem num="•" level={2}>Melakukan pembayaran tepat waktu sesuai kesepakatan.</DocListItem>
                        <DocListItem num="•" level={2}>Melakukan peninjauan (review) dan memberikan masukan/persetujuan atas hasil pengerjaan dengan tepat waktu.</DocListItem>
                      </Box>
                    </DocListItem>
                  </Box>

                  {/* PASAL 5 */}
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#000', textTransform: 'uppercase', mb: 0.8 }}>
                      PASAL 5: PROSEDUR REVISI DAN PERUBAHAN PEKERJAAN
                    </Typography>
                    <DocListItem num="1." level={1}>PIHAK KEDUA berhak meminta revisi atas hasil pekerjaan yang tidak sesuai dengan brief, desain atau spesifikasi yang telah disepakati.</DocListItem>
                    <DocListItem num="2." level={1}>Revisi yang masih termasuk ruang lingkup pekerjaan tidak dikenakan biaya tambahan.</DocListItem>
                    <DocListItem num="3." level={1}>Batas revisi yang termasuk dalam pekerjaan sebanyak {mou.revisionLimitDays || 3} kali revisi.</DocListItem>
                    <DocListItem num="4." level={1}>Perubahan permintaan dari PIHAK KEDUA yang menambah atau mengubah ruang lingkup pekerjaan dapat dikenakan biaya tambahan.</DocListItem>
                    <DocListItem num="5." level={1}>Persetujuan melalui dokumen, email dan/atau WhatsApp dapat dianggap sebagai persetujuan tertulis sepanjang dapat dibuktikan dan memuat kesepakatan yang jelas.</DocListItem>
                  </Box>

                  {/* PASAL 6 */}
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#000', textTransform: 'uppercase', mb: 0.8 }}>
                      PASAL 6: SERAH TERIMA DAN MASA GARANSI
                    </Typography>
                    <DocListItem num="1." level={1}>PIHAK PERTAMA wajib menyerahkan website/produk digital termasuk didalamnya source code dan akses kepada PIHAK KEDUA.</DocListItem>
                    <DocListItem num="2." level={1}>Serah terima pekerjaan dilakukan setelah fitur sesuai dengan spesifikasi teknis yang telah disepakati oleh PARA PIHAK.</DocListItem>
                    <DocListItem num="3." level={1}>
                      Garansi tidak mencakup:
                      <Box sx={{ mt: 0.5 }}>
                        <DocListItem num="a." level={2}>Perubahan fitur atau desain baru</DocListItem>
                        <DocListItem num="b." level={2}>Kerusakan akibat perubahan kode oleh pihak lain</DocListItem>
                        <DocListItem num="c." level={2}>Gangguan hosting, domain, server atau layanan pihak ketiga yang diluar kendali PIHAK PERTAMA</DocListItem>
                        <DocListItem num="d." level={2}>Pekerjaan tambahan setelah masa garansi dapat dikenakan biaya sesuai kesepakatan</DocListItem>
                      </Box>
                    </DocListItem>
                  </Box>

                  {/* PASAL 7 */}
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#000', textTransform: 'uppercase', mb: 0.8 }}>
                      PASAL 7: HAK KEKAYAAN INTELEKTUAL (HKI)
                    </Typography>
                    <DocListItem num="1." level={1}>Seluruh Hak Kekayaan Intelektual atas konten, merek dagang dan data milik PIHAK KEDUA tetap sepenuhnya menjadi milik PIHAK KEDUA.</DocListItem>
                    <DocListItem num="2." level={1}>Setelah pelunasan biaya pekerjaan selesai dilakukan oleh PIHAK KEDUA, hak penggunaan dan akses kode program (source code) website yang dibuat secara khusus diserahkan sepenuhnya kepada PIHAK KEDUA.</DocListItem>
                    <DocListItem num="3." level={1}>PIHAK PERTAMA berhak mencantumkan hasil karya website ini ke dalam portofolio bisnis AtasiLabs kecuali ada perjanjian tertulis lain dari PIHAK KEDUA.</DocListItem>
                  </Box>

                  {/* PASAL 8 */}
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#000', textTransform: 'uppercase', mb: 0.8 }}>
                      PASAL 8: KERAHASIAAN INFORMASI
                    </Typography>
                    <Typography variant="body2" sx={{ lineHeight: 1.6, color: '#334155' }}>
                      PARA PIHAK sepakat untuk menjaga kerahasiaan seluruh data, informasi bisnis, dokumen teknis dan kredensial akses yang diperoleh selama proses kerjasama ini serta tidak menyebarluaskannya kepada pihak ketiga tanpa persetujuan tertulis dari pihak pemilik informasi.
                    </Typography>
                  </Box>

                  {/* PASAL 9 */}
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#000', textTransform: 'uppercase', mb: 0.8 }}>
                      PASAL 9: JANGKA WAKTU DAN PEMBATALAN
                    </Typography>
                    <DocListItem num="1." level={1}>Memorandum of Understanding (MoU) ini berlaku sejak ditandatangani hingga seluruh pengerjaan dan kewajiban selesai oleh PARA PIHAK.</DocListItem>
                    <DocListItem num="2." level={1}>Apabila terjadi pembatalan sepihak oleh PIHAK KEDUA tanpa adanya kelalaian dari PIHAK PERTAMA, maka uang muka (DP) yang telah dibayarkan tidak dapat dikembalikan.</DocListItem>
                  </Box>

                  {/* PASAL 10 */}
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#000', textTransform: 'uppercase', mb: 0.8 }}>
                      PASAL 10: FORCE MAJEURE
                    </Typography>
                    <DocListItem num="1." level={1}>Force Majeure adalah keadaan diluar kendali Para Pihak yang secara langsung menghambat pelaksanaan kewajiban, seperti bencana alam, perang, kerusuhan, gangguan infrastruktur dan kebijakan pemerintah yang mempunyai akibat langsung terhadap tertundanya penyelesaian pekerjaan.</DocListItem>
                    <DocListItem num="2." level={1}>Para Pihak akan melakukan musyawarah untuk menentukan penyesuaian jadwal, metode penyelesaian atau tindakan lain yang diperlukan.</DocListItem>
                  </Box>

                  {/* PASAL 11 */}
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#000', textTransform: 'uppercase', mb: 0.5 }}>
                      PASAL 11: PENYELESAIAN PERSELISIHAN
                    </Typography>
                    <Typography variant="body2" sx={{ pl: 1, lineHeight: 1.5 }}>
                      Apabila terjadi perselisihan dikemudian hari yang timbul akibat pelaksanaan MoU ini, PARA PIHAK sepakat untuk menyelesaikannya secara musyawarah untuk mufakat. Apabila musyawarah tidak mencapai kesepakatan, maka akan diselesaikan melalui jalur hukum yang berlaku.
                    </Typography>
                  </Box>

                  {/* PASAL 12 */}
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#000', textTransform: 'uppercase', mb: 0.5 }}>
                      PASAL 12: PENUTUP
                    </Typography>
                    <Typography variant="body2" sx={{ pl: 1, lineHeight: 1.5 }}>
                      Demikian Memorandum of Understanding (MoU) ini dibuat dalam bentuk dokumen elektronik yang memiliki kekuatan hukum sesuai ketentuan yang berlaku untuk digunakan sebagaimana mestinya.
                    </Typography>
                  </Box>

                  {/* Signature Footer matching Formal Indonesian Official Document Standards */}
                  <DocumentSignatureFooter
                    locationCity="Subang"
                    dateStr={mou.date}
                    party1Title="PIHAK PERTAMA"
                    party1Sub="ATASILABS"
                    party1Name={party1Name}
                    party1Role={party1Role}
                    party1Sig={mou.party1Signature}
                    onSignParty1Cb={onSignParty1}
                    party2Title="PIHAK KEDUA"
                    party2Sub={mou.clientCompany}
                    party2Name={party2Name}
                    party2Role={party2Role}
                    party2Sig={mou.party2Signature}
                    onSignParty2Cb={onSignParty2}
                  />
                </Box>
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <td style={{ padding: 0, margin: 0, border: 'none', background: 'transparent', height: '2.2cm' }}>
                <div className="footer-space" style={{ height: '3.5cm' }}></div>
              </td>
            </tr>
          </tfoot>
        </table>
      </Paper>
    );
  }

  // Render SPK (Surat Perintah Kerja Freelancer)
  if (type === 'SPK') {
    const spk = data as SPKData;
    const party1Name = spk.party1Signature?.auditTrail?.signedBy || spk.atasilabsPic || 'Cecep Fahmidin';
    const party1Role = spk.party1Signature?.auditTrail?.signerRole || getDynamicSignerRole(party1Name, spk.atasilabsRole || 'CTO / IT Lead Atasilabs');
    const party2Name = spk.party2Signature?.auditTrail?.signedBy || spk.freelancerName || 'Freelancer Partner';
    const party2Role = spk.party2Signature?.auditTrail?.signerRole || getDynamicSignerRole(party2Name, `Mitra Developer (NIK: ${spk.freelancerNik || '-'})`);

    return (
      <Paper
        elevation={0}
        className="printable-document"
        sx={{
          p: 0,
          borderRadius: 3,
          border: '1px solid rgba(0,0,0,0.12)',
          bgcolor: '#FFFFFF',
          color: '#0f172a',
          fontFamily: 'Inter, Arial, sans-serif',
          boxShadow: '0 4px 24px rgba(0,0,0,0.15)',
          position: 'relative',
          overflow: 'hidden',
          width: '100%',
          maxWidth: '100%',
          boxSizing: 'border-box',
          '& .MuiTypography-root': { color: 'inherit' },
          '& .MuiTypography-colorTextSecondary': { color: '#475569 !important' },
          '& .MuiTableCell-root': { color: '#0f172a' },
        }}
      >
        {/* Full-bleed Background Header SVG Banner */}
        <Box
          className="repeat-page-header-bg"
          sx={{
            width: '100%',
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            zIndex: 0,
            pointerEvents: 'none',
          }}
        >
          <Box
            component="img"
            src="/header.svg"
            alt="Header Background Atasilabs"
            sx={{
              width: '100%',
              height: 'auto',
              display: 'block',
            }}
          />
        </Box>

        {/* Full-bleed Background Footer SVG Banner */}
        <Box
          className="repeat-page-footer-bg"
          sx={{
            width: '100%',
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            zIndex: 0,
            pointerEvents: 'none',
          }}
        >
          <Box
            component="img"
            src="/footer.svg"
            alt="Footer Background Atasilabs"
            sx={{
              width: '100%',
              height: 'auto',
              position: 'absolute',
              bottom: 0,
              left: 0,
              display: 'block',
            }}
          />
        </Box>

        {/* Multi-Page Print Layout Table Container */}
        <table className="print-layout-table" style={{ width: '100%', borderCollapse: 'collapse', border: 'none', margin: 0, padding: 0 }}>
          <thead>
            <tr>
              <th style={{ padding: 0, margin: 0, border: 'none', background: 'transparent', height: '4.0cm' }}>
                <div className="header-space" style={{ height: '4.0cm' }}></div>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={{ padding: 0, margin: 0, border: 'none', background: 'transparent' }}>
                {/* Document Content Body */}
                <Box
                  className="doc-content-body"
                  sx={{
                    position: 'relative',
                    zIndex: 1,
                    px: { xs: 2, sm: '1cm' },
                    pb: 1,
                  }}
                >
                  {/* Top Document Header Title & Metadata Table */}
                  <Box sx={{ width: '100%', display: 'block', mb: 2, clear: 'both' }}>
                    {/* 1. Judul SPK Align Center */}
                    <Box
                      className="doc-title-block"
                      sx={{
                        width: '100%',
                        display: 'block',
                        textAlign: 'center',
                        clear: 'both',
                        '@media screen': {
                          mt: { xs: 1, sm: '2cm' },
                          mb: { xs: 1.5, sm: 'calc(8px + 0.5cm)' },
                        },
                        '@media print': {
                          mt: 0,
                          mb: 1,
                        },
                      }}
                    >
                      <Typography variant="h6" sx={{ fontWeight: 800, color: '#0f172a', fontSize: { xs: '1.05rem', sm: '1.35rem' }, lineHeight: 1.2, textTransform: 'uppercase', letterSpacing: { xs: '0.02em', sm: '0.05em' }, display: 'block', width: '100%', textAlign: 'center' }}>
                        SURAT PERINTAH KERJA (SPK)
                      </Typography>
                      <Typography variant="caption" sx={{ fontWeight: 700, color: '#334155', display: 'block', mt: 0.5, letterSpacing: '0.02em' }}>
                        PENGEMBANGAN WEBSITE DAN PRODUK DIGITAL
                      </Typography>
                    </Box>

                    {/* 2. Metadata Table Rata Kanan */}
                    <Box className="doc-metadata-container" sx={{ width: '100%', display: 'flex', justifyContent: { xs: 'stretch', sm: 'flex-end' }, alignItems: 'center', mt: { xs: 1, sm: 2 }, mb: { xs: 1.5, sm: 2 }, clear: 'both' }}>
                      <TableContainer component={Box} sx={{ border: '1px solid #000', borderRadius: 0, display: 'inline-block', bgcolor: 'transparent', width: { xs: '100%', sm: 'auto' }, maxWidth: { xs: '100%', sm: '340px' } }}>
                        <Table size="small" sx={{ width: '100%', '& .MuiTableCell-root': { py: 0.15, px: 0.8, fontSize: '0.68rem', lineHeight: 1.25, border: '1px solid #000', textAlign: 'left' } }}>
                          <TableBody>
                            <TableRow>
                              <TableCell sx={{ fontWeight: 700, bgcolor: 'transparent', width: '35%', py: 0.15, px: 0.8 }}>No. SPK</TableCell>
                              <TableCell sx={{ py: 0.15, px: 0.8 }}>: {spk.spkNumber || '..../SPK-ATL/..../20...'}</TableCell>
                            </TableRow>
                            <TableRow>
                              <TableCell sx={{ fontWeight: 700, bgcolor: 'transparent', py: 0.15, px: 0.8 }}>Tanggal</TableCell>
                              <TableCell sx={{ py: 0.15, px: 0.8 }}>: {spk.date || '-'}</TableCell>
                            </TableRow>
                          </TableBody>
                        </Table>
                      </TableContainer>
                    </Box>
                  </Box>

                  {/* Pembukaan SPK */}
                  <Typography variant="body2" sx={{ color: '#334155', mb: 2, lineHeight: 1.6 }}>
                    Pada hari ini, <strong>{parseIndonesianDateParts(spk.date).dayName || spk.dayName || '.....'}</strong>, Tanggal <strong>{spk.date}</strong>, telah dibuat Surat Perintah Kerja (SPK), diantara:
                  </Typography>

                  {/* Identitas Pihak 1 & Pihak 2 */}
                  <Grid container spacing={2} sx={{ mb: 2 }}>
                    <Grid item xs={12} sm={6}>
                      <Paper variant="outlined" sx={{ p: 1.5, height: '100%', bgcolor: '#f8fafc', borderColor: '#cbd5e1' }}>
                        <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#0f172a', mb: 0.8, textTransform: 'uppercase' }}>
                          PIHAK PERTAMA (Atasilabs)
                        </Typography>
                        <Table size="small" sx={{ '& .MuiTableCell-root': { py: 0.3, px: 0.8, fontSize: '0.8rem', border: 'none' } }}>
                          <TableBody>
                            <TableRow><TableCell sx={{ fontWeight: 700, width: '38%' }}>Nama Perusahaan</TableCell><TableCell>: ATASILABS</TableCell></TableRow>
                            <TableRow><TableCell sx={{ fontWeight: 700 }}>Penanggung Jawab</TableCell><TableCell>: {party1Name}</TableCell></TableRow>
                            <TableRow><TableCell sx={{ fontWeight: 700 }}>Jabatan</TableCell><TableCell>: {party1Role}</TableCell></TableRow>
                            <TableRow><TableCell sx={{ fontWeight: 700 }}>Alamat</TableCell><TableCell>: {spk.atasilabsAddress || 'Jl. Cinangsi, RT 003 RW 001, Subang'}</TableCell></TableRow>
                            <TableRow><TableCell sx={{ fontWeight: 700 }}>No. WhatsApp</TableCell><TableCell>: {spk.atasilabsWhatsapp || '0812-3456-7890'}</TableCell></TableRow>
                            <TableRow><TableCell sx={{ fontWeight: 700 }}>Email Perusahaan</TableCell><TableCell>: {spk.atasilabsEmail || 'atasilabs@gmail.com'}</TableCell></TableRow>
                          </TableBody>
                        </Table>
                        <Typography variant="caption" sx={{ fontStyle: 'italic', display: 'block', mt: 1, color: '#475569' }}>
                          Dalam hal ini bertindak atas nama Atasilabs, selanjutnya disebut <strong>PIHAK PERTAMA</strong>.
                        </Typography>
                      </Paper>
                    </Grid>

                    <Grid item xs={12} sm={6}>
                      <Paper variant="outlined" sx={{ p: 1.5, height: '100%', bgcolor: '#f8fafc', borderColor: '#cbd5e1' }}>
                        <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#0f172a', mb: 0.8, textTransform: 'uppercase' }}>
                          PIHAK KEDUA (Freelancer)
                        </Typography>
                        <Table size="small" sx={{ '& .MuiTableCell-root': { py: 0.3, px: 0.8, fontSize: '0.8rem', border: 'none' } }}>
                          <TableBody>
                            <TableRow><TableCell sx={{ fontWeight: 700, width: '38%' }}>Nama Freelancer</TableCell><TableCell>: {party2Name}</TableCell></TableRow>
                            <TableRow><TableCell sx={{ fontWeight: 700 }}>NIK</TableCell><TableCell>: {spk.freelancerNik || '-'}</TableCell></TableRow>
                            <TableRow><TableCell sx={{ fontWeight: 700 }}>Alamat</TableCell><TableCell>: {spk.freelancerAddress || '-'}</TableCell></TableRow>
                            <TableRow><TableCell sx={{ fontWeight: 700 }}>No. WhatsApp</TableCell><TableCell>: {spk.freelancerWhatsapp || '-'}</TableCell></TableRow>
                            <TableRow><TableCell sx={{ fontWeight: 700 }}>Email</TableCell><TableCell>: {spk.freelancerEmail || '-'}</TableCell></TableRow>
                            <TableRow><TableCell sx={{ fontWeight: 700 }}>Status / Peran</TableCell><TableCell>: {spk.freelancerStatus || 'Freelancer Partner'}</TableCell></TableRow>
                            <TableRow><TableCell sx={{ fontWeight: 700 }}>Bank / No Rek</TableCell><TableCell>: {spk.freelancerBankInfo || '-'}</TableCell></TableRow>
                          </TableBody>
                        </Table>
                        <Typography variant="caption" sx={{ fontStyle: 'italic', display: 'block', mt: 1, color: '#475569' }}>
                          Dalam hal ini sebagai Freelancer, selanjutnya disebut <strong>PIHAK KEDUA</strong>.
                        </Typography>
                      </Paper>
                    </Grid>
                  </Grid>

                  <Typography variant="body2" sx={{ mb: 2, lineHeight: 1.6 }}>
                    PIHAK PERTAMA dan PIHAK KEDUA secara bersama sama disebut <strong>“Para Pihak”</strong>. Para Pihak sepakat untuk mengadakan Surat Perintah Kerja (SPK) yang terdiri dari 14 (empat belas) Pasal, sebagai berikut:
                  </Typography>

                  {/* PASAL 1 */}
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#000', textTransform: 'uppercase', mb: 0.8 }}>
                      PASAL 1: DASAR DAN MAKSUD PERINTAH KERJA
                    </Typography>
                    <DocListItem num="1." level={1}>PIHAK PERTAMA merupakan pihak yang menerima pesanan pembuatan website dari klien.</DocListItem>
                    <DocListItem num="2." level={1}>PIHAK PERTAMA memberikan perintah kerja kepada PIHAK KEDUA untuk melaksanakan pekerjaan pembuatan dan/atau pengembangan website sesuai dengan spesifikasi, ketentuan dan target serta hanya berlaku untuk satu proyek pembuatan website.</DocListItem>
                    <DocListItem num="3." level={1}>PIHAK KEDUA menyatakan bersedia menerima dan melaksanakan pekerjaan secara professional, tepat waktu dan bertanggung jawab.</DocListItem>
                    <DocListItem num="4." level={1}>Surat Perintah Kerja ini merupakan dokumen perintah kerja antara PIHAK PERTAMA dan PIHAK KEDUA, dan bukan merupakan perjanjian langsung antara PIHAK KEDUA dengan klien PIHAK PERTAMA.</DocListItem>
                  </Box>

                  {/* PASAL 2 */}
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#000', textTransform: 'uppercase', mb: 0.8 }}>
                      PASAL 2: RUANG LINGKUP PEKERJAAN
                    </Typography>
                    <DocListItem num="1." level={1}>Mempelajari brief dan spesifikasi website.</DocListItem>
                    <DocListItem num="2." level={1}>Membuat dan/atau mengembangkan website sesuai dengan petunjuk teknis dalam Requirement Specification Document (RSD).</DocListItem>
                    <DocListItem num="3." level={1}>Mengimplementasikan halaman, fitur dan teknologi yang disepakati.</DocListItem>
                    <DocListItem num="4." level={1}>Melakukan pengujian, perbaikan bug dan deployment apabila termasuk pekerjaan.</DocListItem>
                    <DocListItem num="5." level={1}>Menyerahkan source code, file dan akses sesuai ketentuan dalam Surat Perintah Kerja.</DocListItem>
                  </Box>

                  {/* PASAL 3 */}
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#000', textTransform: 'uppercase', mb: 0.8 }}>
                      PASAL 3: JANGKA WAKTU PELAKSANAAN PEKERJAAN
                    </Typography>
                    <DocListItem num="1." level={1}>PIHAK KEDUA wajib menyelesaikan pekerjaan pada Tanggal <strong>{spk.deadlineDate || '-'}</strong> sesuai jadwal yang disepakati.</DocListItem>
                    <DocListItem num="2." level={1}>PIHAK KEDUA wajib memberikan laporan progres pekerjaan secara berkala melalui grup resmi Atasilabs.</DocListItem>
                    <DocListItem num="3." level={1}>Keterlambatan akibat keterlambatan materi, akses, keputusan klien atau perubahan scope dapat menjadi dasar penyesuaian waktu penyelesaian.</DocListItem>
                  </Box>

                  {/* PASAL 4 */}
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#000', textTransform: 'uppercase', mb: 0.8 }}>
                      PASAL 4: NILAI PEKERJAAN DAN PEMBAYARAN
                    </Typography>
                    <DocListItem num="1." level={1}>
                      Total nilai pekerjaan sebesar <strong>Rp {spk.totalNominal?.toLocaleString('id-ID') || 0} ({spk.totalNominalTerbilang || '-'})</strong>.
                    </DocListItem>
                    <DocListItem num="2." level={1}>
                      Pembayaran dilakukan dengan ketentuan:
                    </DocListItem>

                    <TableContainer component={Paper} variant="outlined" sx={{ my: 1, ml: 3, maxWidth: 600 }}>
                      <Table size="small" sx={{ '& .MuiTableCell-root': { py: 0.4, px: 1.5, fontSize: '0.8rem', border: '1px solid #cbd5e1' } }}>
                        <TableHead sx={{ bgcolor: '#f1f5f9' }}>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 800 }}>Tahap</TableCell>
                            <TableCell sx={{ fontWeight: 800, width: '20%' }}>Persentase</TableCell>
                            <TableCell sx={{ fontWeight: 800, width: '35%' }}>Nominal</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          <TableRow>
                            <TableCell>SPK ditandatangani</TableCell>
                            <TableCell>{spk.dpPercent || 40}%</TableCell>
                            <TableCell sx={{ fontWeight: 700 }}>Rp {spk.dpNominal?.toLocaleString('id-ID') || 0}</TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell>Pelunasan setelah pekerjaan selesai dan diterima Atasilabs</TableCell>
                            <TableCell>{spk.finalPercent || 60}%</TableCell>
                            <TableCell sx={{ fontWeight: 700 }}>Rp {spk.finalNominal?.toLocaleString('id-ID') || 0}</TableCell>
                          </TableRow>
                          <TableRow sx={{ bgcolor: '#f8fafc' }}>
                            <TableCell sx={{ fontWeight: 800 }}>Total</TableCell>
                            <TableCell sx={{ fontWeight: 800 }}>100%</TableCell>
                            <TableCell sx={{ fontWeight: 800, color: '#0f172a' }}>Rp {spk.totalNominal?.toLocaleString('id-ID') || 0}</TableCell>
                          </TableRow>
                        </TableBody>
                      </Table>
                    </TableContainer>

                    <DocListItem num="3." level={1}>Pelunasan kepada PIHAK KEDUA dilakukan setelah pekerjaan sesuai dengan spesifikasi dan hasil pekerjaan diserahkan kepada PIHAK PERTAMA.</DocListItem>
                    <DocListItem num="4." level={1}>PIHAK PERTAMA berhak menunda pembayaran atas bagian pekerjaan yang belum memenuhi ketentuan dalam Surat Perintah Kerja ini.</DocListItem>
                    <DocListItem num="5." level={1}>Pekerjaan tambahan dibayar berdasarkan persetujuan tertulis.</DocListItem>
                  </Box>

                  {/* PASAL 5 */}
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#000', textTransform: 'uppercase', mb: 0.8 }}>
                      PASAL 5: KEWAJIBAN PIHAK PERTAMA
                    </Typography>
                    <DocListItem num="1." level={1}>Memberikan brief, spesifikasi dan informasi yang diperlukan untuk pelaksanaan pekerjaan.</DocListItem>
                    <DocListItem num="2." level={1}>Menyediakan grup komunikasi resmi untuk koordinasi teknis pelaksanaan pekerjaan.</DocListItem>
                    <DocListItem num="3." level={1}>Melakukan pemeriksaan terhadap hasil pekerjaan.</DocListItem>
                    <DocListItem num="4." level={1}>Membayar nilai pekerjaan sesuai dengan kesepakatan setelah kewajiban PIHAK KEDUA terpenuhi.</DocListItem>
                    <DocListItem num="5." level={1}>Memberitahukan perubahan kebutuhan klien yang berpengaruh terhadap ruang lingkup pekerjaan.</DocListItem>
                  </Box>

                  {/* PASAL 6 */}
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#000', textTransform: 'uppercase', mb: 0.8 }}>
                      PASAL 6: KEWAJIBAN PIHAK KEDUA
                    </Typography>
                    <DocListItem num="1." level={1}>Melaksanakan pekerjaan secara professional, teliti dan bertanggung jawab.</DocListItem>
                    <DocListItem num="2." level={1}>Mengikuti brief, spesifikasi dan instruksi kerja yang diberikan PIHAK PERTAMA.</DocListItem>
                    <DocListItem num="3." level={1}>Memberitahukan kendala teknis maupun nonteknis yang berpotensi menghambat pekerjaan.</DocListItem>
                    <DocListItem num="4." level={1}>Memberikan laporan perkembangan pekerjaan secara berkala.</DocListItem>
                    <DocListItem num="5." level={1}>Tidak mengalihkan pekerjaan kepada freelancer atau pihak ketiga lain tanpa persetujuan PIHAK PERTAMA.</DocListItem>
                    <DocListItem num="6." level={1}>Menjaga kerahasiaan dan keamanan seluruh akun, akses, source code, data dan informasi proyek.</DocListItem>
                    <DocListItem num="7." level={1}>Melakukan perbaikan bug yang menjadi tanggung jawabnya selama masa garansi.</DocListItem>
                    <DocListItem num="8." level={1}>Menyerahkan hasil pekerjaan sesuai dengan ketentuan dalam Surat Perintah Kerja.</DocListItem>
                    <DocListItem num="9." level={1}>Mengembalikan dan/atau menghapus data dan akses proyek setelah pekerjaan berakhir sesuai instruksi PIHAK PERTAMA.</DocListItem>
                  </Box>

                  {/* PASAL 7 */}
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#000', textTransform: 'uppercase', mb: 0.8 }}>
                      PASAL 7: HAK KEKAYAAN INTELEKTUAL DAN SOURCE CODE
                    </Typography>
                    <DocListItem num="1." level={1}>Seluruh hasil pekerjaan yang dibuat secara khusus untuk proyek ini dan telah dibayar lunas oleh PIHAK PERTAMA menjadi hak PIHAK PERTAMA.</DocListItem>
                    <DocListItem num="2." level={1}>
                      Hasil pekerjaan sebagaimana yang dimaksud pada ayat (1), meliputi:
                      <Box sx={{ mt: 0.5 }}>
                        <DocListItem num="a." level={2}>File desain</DocListItem>
                        <DocListItem num="b." level={2}>Source code</DocListItem>
                        <DocListItem num="c." level={2}>Struktur database</DocListItem>
                        <DocListItem num="d." level={2}>Dokumentasi</DocListItem>
                        <DocListItem num="e." level={2}>Konfigurasi</DocListItem>
                        <DocListItem num="f." level={2}>File pendukung, dan</DocListItem>
                        <DocListItem num="g." level={2}>Hasil pekerjaan lain yang secara khusus dibuat untuk proyek.</DocListItem>
                      </Box>
                    </DocListItem>
                    <DocListItem num="3." level={1}>PIHAK KEDUA dilarang menjual kembali, mendistribusikan, memberikan dan/atau menggunakan ulang hasil pekerjaan untuk pihak lain tanpa persetujuan PIHAK PERTAMA.</DocListItem>
                    <DocListItem num="4." level={1}>PIHAK KEDUA menjamin bahwa hasil pekerjaan yang dibuat tidak secara sengaja melanggar Hak Kekayaan Intelektual pihak lain.</DocListItem>
                    <DocListItem num="5." level={1}>Apabila terdapat tuntutan pihak ketiga akibat pelanggaran yang disebabkan oleh tindakan atau kelalaian PIHAK KEDUA, PIHAK KEDUA wajib bertanggung jawab sesuai dengan ketentuan hukum yang berlaku.</DocListItem>
                    <DocListItem num="6." level={1}>PIHAK KEDUA dilarang menahan, menghapus, menyembunyikan dan/atau mengunci akses source code maupun hasil pekerjaan yang telah menjadi hak PIHAK PERTAMA secara tidak sah.</DocListItem>
                  </Box>

                  {/* PASAL 8 */}
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#000', textTransform: 'uppercase', mb: 0.8 }}>
                      PASAL 8: KOMUNIKASI DAN HUBUNGAN DENGAN KLIEN
                    </Typography>
                    <DocListItem num="1." level={1}>PIHAK KEDUA diperbolehkan berkomunikasi langsung dengan klien untuk keperluan teknis proyek sepanjang dilakukan melalui grup resmi atau media yang disetujui oleh PIHAK PERTAMA.</DocListItem>
                    <DocListItem num="2." level={1}>PIHAK KEDUA wajib menjaga sikap profesional, sopan dan tidak memberikan pernyataan yang dapat merugikan reputasi Atasilabs.</DocListItem>
                    <DocListItem num="3." level={1}>PIHAK KEDUA wajib memberikan respon terhadap setiap pertanyaan, permintaan informasi atau kendala dari klien yang berkaitan dengan aspek teknis proyek paling lambat 60 (enam puluh) menit sejak pesan diterima dalam jam kerja yang disepakati oleh PARA PIHAK.</DocListItem>
                    <DocListItem num="4." level={1}>Setiap perubahan scope, fitur, biaya atau jadwal yang berasal dari klien wajib dikonfirmasi kepada PIHAK PERTAMA sebelum dilaksanakan.</DocListItem>
                    <DocListItem num="5." level={1}>PIHAK KEDUA dilarang membahas harga, menerima pembayaran atau membuat kesepakatan komersial langsung dengan klien tanpa persetujuan PIHAK PERTAMA.</DocListItem>
                  </Box>

                  {/* PASAL 9 */}
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#000', textTransform: 'uppercase', mb: 0.8 }}>
                      PASAL 9: PROSEDUR REVISI DAN PERUBAHAN PEKERJAAN
                    </Typography>
                    <DocListItem num="1." level={1}>PIHAK PERTAMA berhak meminta revisi atas hasil pekerjaan yang tidak sesuai dengan brief, desain atau spesifikasi yang telah disepakati.</DocListItem>
                    <DocListItem num="2." level={1}>Revisi yang masih termasuk ruang lingkup pekerjaan wajib dilakukan tanpa biaya tambahan.</DocListItem>
                    <DocListItem num="3." level={1}>Batas revisi desain atau tampilan yang termasuk dalam pekerjaan maksimal sebanyak 3 (tiga) kali putaran revisi.</DocListItem>
                    <DocListItem num="4." level={1}>Revisi akibat kesalahan atau ketidaksesuaian hasil pekerjaan PIHAK KEDUA tidak dihitung sebagai kuota revisi.</DocListItem>
                    <DocListItem num="5." level={1}>Perubahan permintaan klien yang menambah atau mengubah ruang lingkup dapat dikenakan biaya tambahan.</DocListItem>
                    <DocListItem num="6." level={1}>
                      Setiap pekerjaan tambahan wajib disetujui secara tertulis, mengenai:
                      <Box sx={{ mt: 0.5 }}>
                        <DocListItem num="a." level={2}>Deskripsi pekerjaan</DocListItem>
                        <DocListItem num="b." level={2}>Biaya tambahan</DocListItem>
                        <DocListItem num="c." level={2}>Perubahan waktu pengerjaan, dan</DocListItem>
                        <DocListItem num="d." level={2}>Ketentuan pembayaran.</DocListItem>
                      </Box>
                    </DocListItem>
                    <DocListItem num="7." level={1}>Persetujuan melalui email dan/atau WhatsApp dapat dianggap sebagai persetujuan tertulis sepanjang dapat dibuktikan dan memuat kesepakatan yang jelas.</DocListItem>
                  </Box>

                  {/* PASAL 10 */}
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#000', textTransform: 'uppercase', mb: 0.8 }}>
                      PASAL 10: PENGUJIAN, SERAH TERIMA DAN MASA GARANSI
                    </Typography>
                    <DocListItem num="1." level={1}>
                      PIHAK KEDUA wajib menyerahkan website/produk digital untuk dilakukan pemeriksaan oleh PIHAK PERTAMA.
                    </DocListItem>
                    <DocListItem num="2." level={1}>
                      Apabila ditemukan bug atau ketidaksesuaian yang menjadi tanggung jawab PIHAK KEDUA, PIHAK KEDUA wajib melakukan perbaikan maksimal 7 (tujuh) hari kerja sejak pemberitahuan diterima.
                    </DocListItem>
                    <DocListItem num="3." level={1}>
                      Serah terima pekerjaan dilakukan setelah:
                      <Box sx={{ mt: 0.5 }}>
                        <DocListItem num="a." level={2}>Fitur sesuai spesifikasi</DocListItem>
                        <DocListItem num="b." level={2}>Bug yang menjadi tanggung jawab PIHAK KEDUA telah diperbaiki</DocListItem>
                        <DocListItem num="c." level={2}>Menyerahkan file, source code dan akses yang menjadi bagian dari pekerjaan</DocListItem>
                      </Box>
                    </DocListItem>
                    <DocListItem num="4." level={1}>
                      Garansi tidak mencakup:
                      <Box sx={{ mt: 0.5 }}>
                        <DocListItem num="a." level={2}>Perubahan fitur atau desain baru</DocListItem>
                        <DocListItem num="b." level={2}>Kerusakan akibat perubahan kode oleh pihak lain</DocListItem>
                        <DocListItem num="c." level={2}>Gangguan hosting, domain, server atau layanan pihak ketiga diluar kendali PIHAK KEDUA</DocListItem>
                        <DocListItem num="d." level={2}>Pekerjaan tambahan setelah masa garansi dapat dikenakan biaya sesuai kesepakatan</DocListItem>
                      </Box>
                    </DocListItem>
                  </Box>

                  {/* PASAL 11 */}
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#000', textTransform: 'uppercase', mb: 0.8 }}>
                      PASAL 11: SANKSI DAN WANPRESTASI
                    </Typography>
                    <DocListItem num="1." level={1}>
                      Wanprestasi meliputi keterlambatan tanpa alasan, tidak menyelesaikan pekerjaan, tidak memperbaiki bug, pengalihan pekerjaan tanpa izin atau tindakan lain yang melanggar Surat Perintah Kerja.
                    </DocListItem>
                    <DocListItem num="2." level={1}>
                      PIHAK PERTAMA dapat memberikan teguran tertulis dan kesempatan perbaikan selama 3 (tiga) hari kerja.
                    </DocListItem>
                    <DocListItem num="3." level={1}>
                      Denda keterlambatan ditetapkan sebesar {spk.penaltyPerDayPercent || 0.5}% dari nilai pekerjaan per hari, maksimal {spk.maxPenaltyPercent || 10}% dari nilai pekerjaan.
                    </DocListItem>
                    <DocListItem num="4." level={1}>
                      PIHAK PERTAMA dapat memotong pembayaran yang belum dibayarkan untuk denda keterlambatan.
                    </DocListItem>
                    <DocListItem num="5." level={1}>
                      Denda tidak dapat dikenakan apabila keterlambatan disebabkan PIHAK PERTAMA, klien, perubahan scope atau force majeure.
                    </DocListItem>
                  </Box>

                  {/* PASAL 12 */}
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#000', textTransform: 'uppercase', mb: 0.8 }}>
                      PASAL 12: PENYELESAIAN PERSELISIHAN
                    </Typography>
                    <DocListItem num="1." level={1}>
                      Setiap perselisihan akan diselesaikan terlebih dahulu melalui musyawarah untuk mufakat.
                    </DocListItem>
                    <DocListItem num="2." level={1}>
                      Apabila dalam waktu 30 (tiga puluh) hari kalender sejak dimulainya musyawarah tidak tercapai penyelesaian, Para Pihak sepakat untuk menyelesaikan perselisihan melalui jalur hukum sesuai ketentuan peraturan perundang – undangan yang berlaku.
                    </DocListItem>
                  </Box>

                  {/* PASAL 13 */}
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#000', textTransform: 'uppercase', mb: 0.8 }}>
                      PASAL 13: FORCE MAJEURE
                    </Typography>
                    <DocListItem num="1." level={1}>
                      Force majeure adalah keadaan di luar kendali Para Pihak yang secara langsung menghambat pelaksanaan kewajiban, seperti bencana alam, perang, kerusuhan, gangguan infrastruktur besar atau peristiwa lain.
                    </DocListItem>
                    <DocListItem num="2." level={1}>
                      Para Pihak akan melakukan musyawarah untuk menentukan penyesuaian jadwal, metode penyelesaian atau tindakan lain yang diperlukan.
                    </DocListItem>
                  </Box>

                  {/* PASAL 14 */}
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#000', textTransform: 'uppercase', mb: 0.8 }}>
                      PASAL 14: PENUTUP
                    </Typography>
                    <Typography variant="body2" sx={{ color: '#334155', lineHeight: 1.6 }}>
                      Demikian Surat Perintah Kerja ini dibuat, Para Pihak telah membaca, memahami dan menyetujui seluruh ketentuan dalam Surat Perintah Kerja ini dan mulai berlaku sejak ditandatangani Para Pihak.
                    </Typography>
                  </Box>

                  {/* Signature Footer matching Formal Indonesian Official Document Standards */}
                  <DocumentSignatureFooter
                    locationCity="Subang"
                    dateStr={spk.date}
                    party1Title="Pihak Pertama"
                    party1Sub="ATASILABS"
                    party1Name={party1Name}
                    party1Role={party1Role}
                    party1Sig={spk.party1Signature}
                    onSignParty1Cb={onSignParty1}
                    party2Title="Pihak Kedua"
                    party2Sub="Freelancer Partner"
                    party2Name={party2Name}
                    party2Role={party2Role}
                    party2Sig={spk.party2Signature}
                    onSignParty2Cb={onSignParty2}
                  />
                </Box>
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <td style={{ padding: 0, margin: 0, border: 'none', background: 'transparent', height: '2.2cm' }}>
                <div className="footer-space" style={{ height: '3.5cm' }}></div>
              </td>
            </tr>
          </tfoot>
        </table>
      </Paper>
    );
  }

  // Render BAST (Berita Acara Serah Terima)
  if (type === 'BAST') {
    const bast = data as BASTData;
    const { dayName, dayNum, monthName, yearNum, formattedDate } = parseIndonesianDateParts(bast.date);
    const party1Name = bast.party1Signature?.auditTrail?.signedBy || bast.atasilabsPic || 'Cecep Fahmidin';
    const party1Role = bast.party1Signature?.auditTrail?.signerRole || getDynamicSignerRole(party1Name, bast.atasilabsRole || 'CEO / IT Lead Atasilabs');
    const party2Name = bast.party2Signature?.auditTrail?.signedBy || bast.clientPic || 'PIC Klien';
    const party2Role = bast.party2Signature?.auditTrail?.signerRole || getDynamicSignerRole(party2Name, bast.clientRole || 'Direktur / Klien');
    const warrantyWords = numberToWordsIDR(bast.warrantyDays || 30).replace(/ Rupiah$/i, '');

    return (
      <Paper
        elevation={0}
        className="printable-document"
        sx={{
          p: 0,
          borderRadius: 3,
          border: '1px solid rgba(0,0,0,0.12)',
          bgcolor: '#FFFFFF',
          color: '#0f172a',
          fontFamily: 'Inter, Arial, sans-serif',
          boxShadow: '0 4px 24px rgba(0,0,0,0.15)',
          position: 'relative',
          overflow: 'hidden',
          width: '100%',
          maxWidth: '100%',
          boxSizing: 'border-box',
          '& .MuiTypography-root': { color: 'inherit' },
          '& .MuiTypography-colorTextSecondary': { color: '#475569 !important' },
          '& .MuiTableCell-root': { color: '#0f172a' },
        }}
      >
        {/* Full-bleed Background Header SVG Banner */}
        <Box
          className="repeat-page-header-bg"
          sx={{
            width: '100%',
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            zIndex: 0,
            pointerEvents: 'none',
          }}
        >
          <Box
            component="img"
            src="/header.svg"
            alt="Header Background Atasilabs"
            sx={{
              width: '100%',
              height: 'auto',
              display: 'block',
            }}
          />
        </Box>

        {/* Full-bleed Background Footer SVG Banner */}
        <Box
          className="repeat-page-footer-bg"
          sx={{
            width: '100%',
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            zIndex: 0,
            pointerEvents: 'none',
          }}
        >
          <Box
            component="img"
            src="/footer.svg"
            alt="Footer Background Atasilabs"
            sx={{
              width: '100%',
              height: 'auto',
              position: 'absolute',
              bottom: 0,
              left: 0,
              display: 'block',
            }}
          />
        </Box>

        {/* Multi-Page Print Layout Table Container */}
        <table className="print-layout-table" style={{ width: '100%', borderCollapse: 'collapse', border: 'none', margin: 0, padding: 0 }}>
          <thead>
            <tr>
              <th style={{ padding: 0, margin: 0, border: 'none', background: 'transparent', height: '4.0cm' }}>
                <div className="header-space" style={{ height: '4.0cm' }}></div>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={{ padding: 0, margin: 0, border: 'none', background: 'transparent' }}>
                {/* Document Content Body */}
                <Box
                  className="doc-content-body"
                  sx={{
                    position: 'relative',
                    zIndex: 1,
                    px: { xs: 2, sm: '1cm' },
                    pb: 1,
                  }}
                >
                  {/* Top Document Header Title & Metadata Table */}
                  <Box sx={{ width: '100%', display: 'block', mb: 2, clear: 'both' }}>
                    {/* 1. Judul BAST Align Center */}
                    <Box
                      className="doc-title-block"
                      sx={{
                        width: '100%',
                        display: 'block',
                        textAlign: 'center',
                        clear: 'both',
                        '@media screen': {
                          mt: { xs: 1, sm: '2cm' },
                          mb: { xs: 1.5, sm: 'calc(8px + 0.5cm)' },
                        },
                        '@media print': {
                          mt: 0,
                          mb: 1,
                        },
                      }}
                    >
                      <Typography variant="h6" sx={{ fontWeight: 800, color: '#0f172a', fontSize: { xs: '1.05rem', sm: '1.35rem' }, lineHeight: 1.2, textTransform: 'uppercase', letterSpacing: { xs: '0.02em', sm: '0.05em' }, display: 'block', width: '100%', textAlign: 'center' }}>
                        BERITA ACARA SERAH TERIMA (BAST)
                      </Typography>
                      <Typography variant="caption" sx={{ fontWeight: 700, color: '#334155', display: 'block', mt: 0.5, letterSpacing: '0.02em' }}>
                        KERJASAMA PEMBUATAN WEBSITE DAN PENGEMBANGAN DIGITAL
                      </Typography>
                    </Box>

                    {/* 2. Metadata Table Rata Kanan */}
                    <Box className="doc-metadata-container" sx={{ width: '100%', display: 'flex', justifyContent: { xs: 'stretch', sm: 'flex-end' }, alignItems: 'center', mt: { xs: 1, sm: 2 }, mb: { xs: 1.5, sm: 2 }, clear: 'both' }}>
                      <TableContainer component={Box} sx={{ border: '1px solid #000', borderRadius: 0, display: 'inline-block', bgcolor: 'transparent', width: { xs: '100%', sm: 'auto' }, maxWidth: { xs: '100%', sm: '340px' } }}>
                        <Table size="small" sx={{ width: '100%', '& .MuiTableCell-root': { py: 0.15, px: 0.8, fontSize: '0.68rem', lineHeight: 1.25, border: '1px solid #000', textAlign: 'left' } }}>
                          <TableBody>
                            <TableRow>
                              <TableCell sx={{ fontWeight: 700, bgcolor: 'transparent', width: '35%', py: 0.15, px: 0.8 }}>Nomor BAST</TableCell>
                              <TableCell sx={{ py: 0.15, px: 0.8 }}>: {bast.bastNumber || '..../BAST/ATL/..../202...'}</TableCell>
                            </TableRow>
                            <TableRow>
                              <TableCell sx={{ fontWeight: 700, bgcolor: 'transparent', py: 0.15, px: 0.8 }}>Tanggal</TableCell>
                              <TableCell sx={{ py: 0.15, px: 0.8 }}>: {bast.date || '-'}</TableCell>
                            </TableRow>
                          </TableBody>
                        </Table>
                      </TableContainer>
                    </Box>
                  </Box>

                  {/* Pembukaan */}
                  <Typography variant="body2" sx={{ lineHeight: 1.6, mb: 1.5 }}>
                    Pada hari ini, <strong>{dayName}</strong>, Tanggal <strong>{dayNum}</strong>, Bulan <strong>{monthName}</strong> Tahun <strong>{yearNum}</strong> ({formattedDate}) telah dilaksanakan serah terima pembuatan website/produk digital, diantara:
                  </Typography>

                  <Box sx={{ mb: 2 }}>
                    <DocListItem num="1." level={1}>
                      <strong>ATASILABS</strong>, sebuah entitas penyedia layanan pengembangan teknologi dan produk digital, berkedudukan di {bast.atasilabsAddress || 'Jl. Cinangsi, RT 003 RW 001, Subang - Jawa Barat'}, dalam hal ini diwakili oleh <strong>{party1Name}</strong> selaku <strong>{party1Role}</strong> yang selanjutnya disebut sebagai <strong>PIHAK PERTAMA</strong>.
                    </DocListItem>
                    <DocListItem num="2." level={1}>
                      <strong>{bast.clientCompany || 'Nama Perusahaan Klien'}</strong>, berkedudukan di {bast.clientAddress || 'Subang, Jawa Barat'}, dalam hal ini diwakili oleh <strong>{party2Name}</strong> selaku <strong>{party2Role}</strong>, yang selanjutnya disebut sebagai <strong>PIHAK KEDUA</strong>.
                    </DocListItem>
                  </Box>

                  <Typography variant="body2" sx={{ lineHeight: 1.6, mb: 2 }}>
                    Para Pihak sepakat dan menyatakan ketentuan Berita Acara Serah Terima, sebagai berikut:
                  </Typography>

                  {/* Section 1 */}
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#000', textTransform: 'uppercase', mb: 0.8 }}>
                      1. PENYELESAIAN PEKERJAAN
                    </Typography>
                    <Typography variant="body2" sx={{ lineHeight: 1.6, color: '#334155' }}>
                      PIHAK PERTAMA telah menyelesaikan 100% pekerjaan pembuatan website/produk digital sesuai dengan spesifikasi teknis dan kesepakatan awal. PIHAK KEDUA telah melakukan pengujian (<em>testing</em>) dan menerima hasil pekerjaan dalam kondisi baik dan berfungsi sebagaimana mestinya.
                    </Typography>
                  </Box>

                  {/* Section 2 */}
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#000', textTransform: 'uppercase', mb: 0.8 }}>
                      2. PENYERAHAN AKSES DAN HAK MILIK ASET
                    </Typography>
                    <Typography variant="body2" sx={{ lineHeight: 1.6, mb: 1, color: '#334155' }}>
                      PIHAK PERTAMA menyerahkan seluruh hak akses operasional kepada PIHAK KEDUA, mencakup:
                    </Typography>

                    <TableContainer component={Paper} variant="outlined" sx={{ mb: 1, maxWidth: 650 }}>
                      <Table size="small" sx={{ '& .MuiTableCell-root': { py: 0.5, px: 1.5, fontSize: '0.85rem', border: '1px solid #000' } }}>
                        <TableBody>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700, width: '28%', bgcolor: '#f8fafc' }}>URL Utama</TableCell>
                            <TableCell sx={{ width: '2%', fontWeight: 700, textAlign: 'center' }}>:</TableCell>
                            <TableCell sx={{ color: '#1d4ed8', fontWeight: 600 }}>{bast.mainUrl || '-'}</TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700, bgcolor: '#f8fafc' }}>Akses Source Code</TableCell>
                            <TableCell sx={{ fontWeight: 700, textAlign: 'center' }}>:</TableCell>
                            <TableCell>{bast.sourceCodeAccess || '-'}</TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 700, bgcolor: '#f8fafc' }}>Akses Panel Admin</TableCell>
                            <TableCell sx={{ fontWeight: 700, textAlign: 'center' }}>:</TableCell>
                            <TableCell>{bast.adminPanelAccess || '-'}</TableCell>
                          </TableRow>
                        </TableBody>
                      </Table>
                    </TableContainer>
                  </Box>

                  {/* Section 3 */}
                  <Box sx={{ mb: 3 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#000', textTransform: 'uppercase', mb: 0.8 }}>
                      3. MASA GARANSI & KETENTUAN PEMELIHARAAN
                    </Typography>
                    <DocListItem num="•" level={1}>
                      PIHAK PERTAMA memberikan masa garansi selama <strong>{bast.warrantyDays || 30} ({warrantyWords})</strong> hari kalender sejak Berita Acara Serah terima (BAST) ditandatangani.
                    </DocListItem>
                    <DocListItem num="•" level={1}>
                      Garansi mencakup perbaikan kesalahan teknis (<em>bug, error</em> atau sistem tidak berjalan sesuai spesifikasi awal).
                    </DocListItem>
                    <DocListItem num="•" level={1}>
                      Permintaan garansi disampaikan melalui kanal komunikasi resmi yang disepakati. PIHAK PERTAMA akan menindaklanjuti laporan paling lambat 1x24 jam setelah laporan diterima dengan waktu penyelesaian menyesuaikan tingkat permasalahan.
                    </DocListItem>
                    <DocListItem num="•" level={1}>
                      Garansi tidak berlaku untuk penambahan fitur baru diluar ruang lingkup (<em>scope</em>) awal atau kerusakan akibat kelalaian/intervensi pihak ketiga (seperti kebocoran kredensial, serangan siber atau modifikasi mandiri pada kode program).
                    </DocListItem>
                  </Box>

                  {/* Penutup */}
                  <Typography variant="body2" sx={{ lineHeight: 1.5, mb: 3 }}>
                    Demikian Berita Acara Serah Terima (BAST) ini dibuat dalam bentuk dokumen elektronik yang memiliki kekuatan hukum sesuai ketentuan yang berlaku untuk digunakan sebagaimana mestinya.
                  </Typography>

                  {/* Signature Footer */}
                  <DocumentSignatureFooter
                    locationCity={bast.locationCity || 'Subang'}
                    dateStr={bast.date}
                    party1Title="Pihak Pertama"
                    party1Sub="ATASILABS"
                    party1Name={party1Name}
                    party1Role={party1Role}
                    party1Sig={bast.party1Signature}
                    onSignParty1Cb={onSignParty1}
                    party2Title="Pihak Kedua"
                    party2Sub={bast.clientCompany || 'Nama Perusahaan Klien'}
                    party2Name={party2Name}
                    party2Role={party2Role}
                    party2Sig={bast.party2Signature}
                    onSignParty2Cb={onSignParty2}
                  />
                </Box>
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <td style={{ padding: 0, margin: 0, border: 'none', background: 'transparent', height: '2.2cm' }}>
                <div className="footer-space" style={{ height: '3.5cm' }}></div>
              </td>
            </tr>
          </tfoot>
        </table>
      </Paper>
    );
  }

  if (type === 'QA') {
    const qa = data as QAData;
    const copySummary = `[LAPORAN QA & CHECKLIST UAT]\nNo: ${qa.docNumber}\nProyek: ${qa.projectTitle}\nKlien: ${qa.clientName}\nStatus Akhir: ${qa.overallStatus}\nStaging: ${qa.stagingUrl}`;

    const toggleOverallStatus = () => {
      if (!onUpdateQA) return;
      const nextMap: Record<string, QAData['overallStatus']> = {
        PASSED: 'NEEDS_REVISION',
        NEEDS_REVISION: 'APPROVED',
        APPROVED: 'FAILED',
        FAILED: 'PASSED',
      };
      const newStatus = nextMap[qa.overallStatus] || 'PASSED';
      onUpdateQA({ ...qa, overallStatus: newStatus, updatedAt: new Date().toISOString() });
    };

    const toggleTestItemStatus = (index: number) => {
      if (!onUpdateQA) return;
      const currentItems = [...(qa.testItems || [])];
      const item = currentItems[index];
      if (!item) return;

      const nextStatusMap: Record<string, 'PASSED' | 'FAILED' | 'PENDING'> = {
        PASSED: 'FAILED',
        FAILED: 'PENDING',
        PENDING: 'PASSED',
      };
      const newStatus = nextStatusMap[item.status] || 'PASSED';
      currentItems[index] = { ...item, status: newStatus };
      onUpdateQA({ ...qa, testItems: currentItems, updatedAt: new Date().toISOString() });
    };

    const setAllTestItemsPassed = () => {
      if (!onUpdateQA) return;
      const updated = (qa.testItems || []).map((ti) => ({ ...ti, status: 'PASSED' as const }));
      onUpdateQA({ ...qa, testItems: updated, overallStatus: 'PASSED', updatedAt: new Date().toISOString() });
    };

    return (
      <Paper
        elevation={0}
        className="printable-document"
        sx={{
          p: 0,
          borderRadius: 3,
          border: '1px solid rgba(0,0,0,0.12)',
          bgcolor: '#FFFFFF',
          color: '#0f172a',
          fontFamily: 'Inter, Arial, sans-serif',
          boxShadow: '0 4px 24px rgba(0,0,0,0.15)',
          position: 'relative',
          overflow: 'hidden',
          width: '100%',
          maxWidth: '100%',
          boxSizing: 'border-box',
          '& .MuiTypography-root': { color: 'inherit' },
          '& .MuiTypography-colorTextSecondary': { color: '#475569 !important' },
          '& .MuiTableCell-root': { color: '#0f172a' },
        }}
      >
        {/* Full-bleed Background Header SVG Banner */}
        <Box
          className="repeat-page-header-bg"
          sx={{
            width: '100%',
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            zIndex: 0,
            pointerEvents: 'none',
          }}
        >
          <Box
            component="img"
            src="/header.svg"
            alt="Header Background Atasilabs"
            sx={{
              width: '100%',
              height: 'auto',
              display: 'block',
            }}
          />
        </Box>

        {/* Full-bleed Background Footer SVG Banner */}
        <Box
          className="repeat-page-footer-bg"
          sx={{
            width: '100%',
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            zIndex: 0,
            pointerEvents: 'none',
          }}
        >
          <Box
            component="img"
            src="/footer.svg"
            alt="Footer Background Atasilabs"
            sx={{
              width: '100%',
              height: 'auto',
              position: 'absolute',
              bottom: 0,
              left: 0,
              display: 'block',
            }}
          />
        </Box>

        {/* Multi-Page Print Layout Table Container */}
        <table className="print-layout-table" style={{ width: '100%', borderCollapse: 'collapse', border: 'none', margin: 0, padding: 0 }}>
          <thead>
            <tr>
              <th style={{ padding: 0, margin: 0, border: 'none', background: 'transparent', height: '4.0cm' }}>
                <div className="header-space" style={{ height: '4.0cm' }}></div>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={{ padding: 0, margin: 0, border: 'none', background: 'transparent' }}>
                {/* Document Content Body */}
                <Box
                  className="doc-content-body"
                  sx={{
                    position: 'relative',
                    zIndex: 1,
                    px: { xs: 2, sm: '1cm' },
                    pb: 1,
                  }}
                >
                  {/* Top Document Header Title & Metadata Table */}

                  {/* Top Document Header Title & Metadata Table */}
                  <Box sx={{ width: '100%', display: 'block', mb: 2, clear: 'both' }}>
                    {/* 1. Judul QA Align Center */}
                    <Box
                      className="doc-title-block"
                      sx={{
                        width: '100%',
                        display: 'block',
                        textAlign: 'center',
                        clear: 'both',
                        '@media screen': {
                          mt: { xs: 1, sm: '2cm' },
                          mb: { xs: 1.5, sm: 'calc(8px + 0.5cm)' },
                        },
                        '@media print': {
                          mt: 0,
                          mb: 1,
                        },
                      }}
                    >
                      <Typography variant="h6" sx={{ fontWeight: 800, color: '#0f172a', fontSize: { xs: '1.05rem', sm: '1.35rem' }, lineHeight: 1.2, textTransform: 'uppercase', letterSpacing: { xs: '0.02em', sm: '0.05em' }, display: 'block', width: '100%', textAlign: 'center' }}>
                        QUALITY ASSURANCE & ACCEPTANCE TEST (QA)
                      </Typography>
                      <Typography variant="caption" sx={{ fontWeight: 700, color: '#334155', display: 'block', mt: 0.5, letterSpacing: '0.02em' }}>
                        REKAPITULASI PENGUJIAN FITUR & CHECKLIST UAT
                      </Typography>
                    </Box>

                    {/* 2. Metadata Table Rata Kanan */}
                    <Box className="doc-metadata-container" sx={{ width: '100%', display: 'flex', justifyContent: { xs: 'stretch', sm: 'flex-end' }, alignItems: 'center', mt: { xs: 1, sm: 2 }, mb: { xs: 1.5, sm: 2 }, clear: 'both' }}>
                      <TableContainer component={Box} sx={{ border: '1px solid #000', borderRadius: 0, display: 'inline-block', bgcolor: 'transparent', width: { xs: '100%', sm: 'auto' }, maxWidth: { xs: '100%', sm: '340px' } }}>
                        <Table size="small" sx={{ width: '100%', '& .MuiTableCell-root': { py: 0.15, px: 0.8, fontSize: '0.68rem', lineHeight: 1.25, border: '1px solid #000', textAlign: 'left' } }}>
                          <TableBody>
                            <TableRow>
                              <TableCell sx={{ fontWeight: 700, bgcolor: 'transparent', width: '35%', py: 0.15, px: 0.8 }}>Nomor QA</TableCell>
                              <TableCell sx={{ py: 0.15, px: 0.8 }}>: {qa.docNumber || '-'}</TableCell>
                            </TableRow>
                            <TableRow>
                              <TableCell sx={{ fontWeight: 700, bgcolor: 'transparent', py: 0.15, px: 0.8 }}>Tanggal</TableCell>
                              <TableCell sx={{ py: 0.15, px: 0.8 }}>: {qa.issueDate || '-'}</TableCell>
                            </TableRow>
                          </TableBody>
                        </Table>
                      </TableContainer>
                    </Box>
                  </Box>

                  {/* Summary Info */}
                  <TableContainer component={Box} sx={{ border: '1px solid #000000', mb: 3, bgcolor: '#ffffff' }}>
                    <Table size="small">
                      <TableBody>
                        <TableRow sx={{ bgcolor: '#ffffff' }}>
                          <TableCell sx={{ fontWeight: 700, width: '30%', bgcolor: '#f1f5f9', color: '#0f172a' }}>Nama Proyek</TableCell>
                          <TableCell sx={{ fontWeight: 800, color: '#0f172a', bgcolor: '#ffffff' }}>{qa.projectTitle}</TableCell>
                        </TableRow>
                        <TableRow sx={{ bgcolor: '#ffffff' }}>
                          <TableCell sx={{ fontWeight: 700, bgcolor: '#f1f5f9', color: '#0f172a' }}>Klien / Instansi</TableCell>
                          <TableCell sx={{ color: '#0f172a', bgcolor: '#ffffff' }}>{qa.clientName}</TableCell>
                        </TableRow>
                        <TableRow sx={{ bgcolor: '#ffffff' }}>
                          <TableCell sx={{ fontWeight: 700, bgcolor: '#f1f5f9', color: '#0f172a' }}>QA Lead & Tester</TableCell>
                          <TableCell sx={{ color: '#0f172a', bgcolor: '#ffffff' }}>{qa.qaLeadName} / {qa.testerName}</TableCell>
                        </TableRow>
                        <TableRow sx={{ bgcolor: '#ffffff' }}>
                          <TableCell sx={{ fontWeight: 700, bgcolor: '#f1f5f9', color: '#0f172a' }}>PIC UAT Klien</TableCell>
                          <TableCell sx={{ color: '#0f172a', bgcolor: '#ffffff' }}>{qa.clientPic}</TableCell>
                        </TableRow>
                        <TableRow sx={{ bgcolor: '#ffffff' }}>
                          <TableCell sx={{ fontWeight: 700, bgcolor: '#f1f5f9', color: '#0f172a' }}>URL Staging Test</TableCell>
                          <TableCell sx={{ color: '#2563eb', fontWeight: 600, bgcolor: '#ffffff' }}>{qa.stagingUrl}</TableCell>
                        </TableRow>
                        <TableRow sx={{ bgcolor: '#ffffff' }}>
                          <TableCell sx={{ fontWeight: 700, bgcolor: '#f1f5f9', color: '#0f172a' }}>Status Pengujian Akhir</TableCell>
                          <TableCell sx={{ bgcolor: '#ffffff' }}>
                            <Tooltip title={onUpdateQA ? 'Klik untuk toggle status pengujian akhir' : ''}>
                              <Chip
                                label={`STATUS AKHIR: ${qa.overallStatus}`}
                                size="small"
                                color={
                                  qa.overallStatus === 'PASSED' || qa.overallStatus === 'APPROVED'
                                    ? 'success'
                                    : qa.overallStatus === 'FAILED'
                                      ? 'error'
                                      : 'warning'
                                }
                                onClick={onUpdateQA && !isClientRole && !isFreelancerRole ? toggleOverallStatus : undefined}
                                sx={{ fontWeight: 800, cursor: onUpdateQA && !isClientRole && !isFreelancerRole ? 'pointer' : 'default' }}
                              />
                            </Tooltip>
                            {onUpdateQA && !isClientRole && !isFreelancerRole && (
                              <Typography variant="caption" color="text.secondary" sx={{ ml: 1, fontSize: '0.68rem' }} className="no-print">
                                (Klik chip untuk ubah status)
                              </Typography>
                            )}
                          </TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </TableContainer>

                  {/* Ringkasan Scope QA */}
                  <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#d97706', mt: 3, mb: 1 }}>
                    RINGKASAN SKENARIO PENGUJIAN & PATOKAN SPESIFIKASI RSD
                  </Typography>
                  <Box sx={{ p: 2, mb: 3, border: '1px solid #000000', bgcolor: '#f8fafc', borderRadius: 1 }}>
                    <Typography variant="body2" sx={{ color: '#334155', fontSize: '0.82rem' }}>
                      {qa.summary}
                    </Typography>
                  </Box>

                  {/* Test Items Table */}
                  <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#d97706', mb: 1.5 }}>
                    DAFTAR CHECKLIST TESTING & VALIDASI FITUR ACUAN RSD
                  </Typography>
                  <TableContainer component={Box} sx={{ border: '1px solid #000000', mb: 3, bgcolor: '#ffffff' }}>
                    <Table size="small">
                      <TableHead sx={{ bgcolor: '#f1f5f9' }}>
                        <TableRow sx={{ bgcolor: '#f1f5f9' }}>
                          <TableCell sx={{ fontWeight: 800, width: '5%', color: '#0f172a', bgcolor: '#f1f5f9' }}>No</TableCell>
                          <TableCell sx={{ fontWeight: 800, width: '25%', color: '#0f172a', bgcolor: '#f1f5f9' }}>Kategori & Ref RSD</TableCell>
                          <TableCell sx={{ fontWeight: 800, width: '30%', color: '#0f172a', bgcolor: '#f1f5f9' }}>Test Case & Skenario</TableCell>
                          <TableCell sx={{ fontWeight: 800, width: '25%', color: '#0f172a', bgcolor: '#f1f5f9' }}>Hasil Diharapkan</TableCell>
                          <TableCell sx={{ fontWeight: 800, width: '15%', color: '#0f172a', bgcolor: '#f1f5f9' }}>Status</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {(qa.testItems || []).map((item, idx) => (
                          <TableRow key={item.id || idx} sx={{ bgcolor: '#ffffff' }}>
                            <TableCell sx={{ color: '#0f172a' }}>{idx + 1}</TableCell>
                            <TableCell sx={{ fontWeight: 700, color: '#0f172a' }}>
                              {item.category}
                              {item.notes && (
                                <Typography variant="caption" display="block" color="text.secondary" sx={{ fontSize: '0.65rem' }}>
                                  {item.notes}
                                </Typography>
                              )}
                            </TableCell>
                            <TableCell sx={{ color: '#0f172a' }}>{item.testCase}</TableCell>
                            <TableCell sx={{ color: '#0f172a' }}>{item.expectedResult}</TableCell>
                            <TableCell>
                              <Tooltip title={onUpdateQA && !isClientRole && !isFreelancerRole ? 'Klik untuk toggle status (PASSED -> FAILED -> PENDING)' : ''}>
                                <Chip
                                  label={item.status}
                                  size="small"
                                  color={
                                    item.status === 'PASSED'
                                      ? 'success'
                                      : item.status === 'FAILED'
                                        ? 'error'
                                        : 'warning'
                                  }
                                  onClick={onUpdateQA && !isClientRole && !isFreelancerRole ? () => toggleTestItemStatus(idx) : undefined}
                                  sx={{ fontWeight: 800, height: 22, fontSize: '0.68rem', cursor: onUpdateQA && !isClientRole && !isFreelancerRole ? 'pointer' : 'default' }}
                                />
                              </Tooltip>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>

                  {/* Signature */}
                  <DocumentSignatureFooter
                    locationCity="Subang / Online"
                    dateStr={qa.issueDate}
                    party1Title="QA LEAD & DEVELOPER"
                    party1Sub="ATASILABS"
                    party1Name={qa.qaLeadName}
                    party1Role="QA Lead & Tech Director"
                    party1Sig={qa.party1Signature}
                    onSignParty1Cb={onSignParty1}
                    party2Title="PIC UAT KLIEN"
                    party2Sub={qa.clientName}
                    party2Name={qa.clientPic}
                    party2Role="Penanggung Jawab UAT Klien"
                    party2Sig={qa.party2Signature}
                    onSignParty2Cb={onSignParty2}
                  />
                </Box>
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <td style={{ padding: 0, margin: 0, border: 'none', background: 'transparent', height: '2.2cm' }}>
                <div className="footer-space" style={{ height: '3.5cm' }}></div>
              </td>
            </tr>
          </tfoot>
        </table>
      </Paper>
    );
  }

  return null;
};
