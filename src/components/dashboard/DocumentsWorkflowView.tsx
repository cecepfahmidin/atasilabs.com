'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Box,
  Typography,
  Paper,
  Grid,
  Chip,
  Button,
  TextField,
  MenuItem,
  Alert,
  useTheme,
} from '@mui/material';
import {
  Edit as EditIcon,
  AutoAwesome as AutoIcon,
  RestartAlt as ResetIcon,
  Gesture as DrawIcon,
  VerifiedUser as SecurityIcon,
  Sync as SyncIcon,
  Print as PrintIcon,
  ContentCopy as CopyIcon,
  Description as DescriptionIcon,
} from '@mui/icons-material';
import {
  INITIAL_CIF_DATA,
  INITIAL_RSD_DATA,
  INITIAL_MOU_DATA,
  INITIAL_SPK_DATA,
  INITIAL_BAST_DATA,
  INITIAL_QA_DATA,
} from '../../data/initialDocuments';
import { DocumentTemplates } from './DocumentTemplates';
import { DocumentFormDialog } from './DocumentFormDialog';
import { SignatureDialog } from './SignatureDialog';
import { CIFData, RSDData, MoUData, SPKData, BASTData, DigitalSignatureData, QAData } from '../../types';
import { useApp } from '../../context/AppContext';
import { supabase } from '../../lib/supabase';
import { generateAutoDocumentsForProject, generateQAFromRSD } from '../../lib/documentGenerator';
import { isActiveProject, isProjectOwnedByClient } from '../../lib/clientProjectRelation';

import { useSearchParams } from 'next/navigation';

export const DocumentsWorkflowView: React.FC = () => {
  const theme = useTheme();
  const {
    projects: rawProjects,
    currentUser,
    showNotification,
    selectedDocumentProjectId,
    setSelectedDocumentProjectId,
    selectedDocumentType,
    setSelectedDocumentType,
  } = useApp();

  const isClientRole = currentUser?.role === 'CLIENT';
  const isFreelancerRole = currentUser?.role === 'FREELANCER';

  const projects = useMemo(() => {
    if (isClientRole) {
      return rawProjects.filter((p) => isProjectOwnedByClient(p, currentUser));
    }

    if (isFreelancerRole) {
      if (!currentUser) return [];
      const nameLower = currentUser.name.toLowerCase();
      return rawProjects.filter(
        (p) =>
          (p.freelancerName && p.freelancerName.toLowerCase().includes(nameLower)) ||
          (p.freelancerId && p.freelancerId === currentUser.id)
      );
    }

    return rawProjects;
  }, [rawProjects, currentUser, isClientRole, isFreelancerRole]);

  const searchParams = useSearchParams();

  const getPreferredProject = () => projects.find(isActiveProject) || projects[0];

  // Active Project Selection (prefer active project; never fall back to hardcoded 'proj-1')
  const [selectedProjectId, setSelectedProjectId] = useState<string>(
    selectedDocumentProjectId || getPreferredProject()?.id || ''
  );

  // Document states
  const initialDocType = isFreelancerRole
    ? selectedDocumentType && ['RSD', 'SPK', 'QA'].includes(selectedDocumentType)
      ? selectedDocumentType
      : 'RSD'
    : selectedDocumentType || 'CIF';

  const [activeDocType, setActiveDocType] = useState<'CIF' | 'RSD' | 'MOU' | 'SPK' | 'BAST' | 'QA'>(
    initialDocType as any
  );

  const [hasSyncUrlParams, setHasSyncUrlParams] = useState(false);

  // Sync project selection from search params or AppContext ONCE on initial load
  useEffect(() => {
    if (!hasSyncUrlParams) {
      const qProjId = searchParams.get('projectId');
      const qDocType = searchParams.get('docType');

      if (qProjId && projects.some((p) => p.id === qProjId)) {
        setSelectedProjectId(qProjId);
        setSelectedDocumentProjectId(qProjId);
      } else if (selectedDocumentProjectId && projects.some((p) => p.id === selectedDocumentProjectId)) {
        setSelectedProjectId(selectedDocumentProjectId);
      } else if (projects.length > 0 && !projects.some((p) => p.id === selectedProjectId)) {
        const preferred = getPreferredProject();
        if (preferred) {
          setSelectedProjectId(preferred.id);
          setSelectedDocumentProjectId(preferred.id);
        }
      }

      if (qDocType) {
        const upper = qDocType.toUpperCase();
        if (['CIF', 'RSD', 'MOU', 'SPK', 'BAST', 'QA'].includes(upper)) {
          if (!isFreelancerRole || ['RSD', 'SPK', 'QA'].includes(upper)) {
            setActiveDocType(upper as any);
            setSelectedDocumentType(upper as any);
          }
        }
      } else if (selectedDocumentType) {
        if (!isFreelancerRole || ['RSD', 'SPK', 'QA'].includes(selectedDocumentType as string)) {
          setActiveDocType(selectedDocumentType as any);
        }
      }

      setHasSyncUrlParams(true);
    }
  }, [searchParams, projects, selectedDocumentProjectId, selectedDocumentType, hasSyncUrlParams, isFreelancerRole, selectedProjectId]);

  // Keep selectedProjectId valid when projects list finishes loading (prefer active project)
  useEffect(() => {
    if (projects.length > 0 && !projects.some((p) => p.id === selectedProjectId)) {
      const preferred = projects.find(isActiveProject) || projects[0];
      if (preferred) {
        setSelectedProjectId(preferred.id);
        setSelectedDocumentProjectId(preferred.id);
      }
    }
  }, [projects, selectedProjectId, setSelectedDocumentProjectId]);
  const [cifData, setCifData] = useState<CIFData>(INITIAL_CIF_DATA[0]);
  const [rsdData, setRsdData] = useState<RSDData>(INITIAL_RSD_DATA[0]);
  const [mouData, setMouData] = useState<MoUData>(INITIAL_MOU_DATA[0]);
  const [spkData, setSpkData] = useState<SPKData>(INITIAL_SPK_DATA[0]);
  const [bastData, setBastData] = useState<BASTData>(INITIAL_BAST_DATA[0]);
  const [qaData, setQaData] = useState<QAData>(INITIAL_QA_DATA[0]);

  const [isDocsLoaded, setIsDocsLoaded] = useState(false);

  // Dialog States
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isSigDialogOpen, setIsSigDialogOpen] = useState(false);
  const [sigPartyTarget, setSigPartyTarget] = useState<'Pihak Pertama' | 'Pihak Kedua'>('Pihak Pertama');

  // Load documents for selected project (check DB API first, fallback to Auto-Gen)
  useEffect(() => {
    const proj = projects.find((p) => p.id === selectedProjectId);
    if (proj) {
      const autoDocs = generateAutoDocumentsForProject(proj);

      const applyDocs = (customData: any) => {
        const activeRsd = customData.rsd || autoDocs.rsd;
        const syncedQa = generateQAFromRSD(activeRsd, proj, customData.qa || autoDocs.qa);
        const initialSpk = INITIAL_SPK_DATA.find((s) => s.projectId === selectedProjectId || s.id === `spk-${selectedProjectId}`);

        setCifData(customData.cif || autoDocs.cif);
        setRsdData(activeRsd);
        setMouData(customData.mou || autoDocs.mou);
        setSpkData(customData.spk || initialSpk || autoDocs.spk);
        setBastData(customData.bast || autoDocs.bast);
        setQaData(syncedQa);
      };

      applyDocs({});
      setIsDocsLoaded(false);

      fetch(`/api/documents?projectId=${selectedProjectId}`)
        .then((res) => res.json())
        .then((res) => {
          if (res.success && res.data) {
            applyDocs(res.data);
          }
        })
        .catch((e) => console.error('Document DB fetch error:', e))
        .finally(() => setIsDocsLoaded(true));

      // ⚡ Realtime event listener for cross-client document updates
      const handleDocUpdateEvent = (e: Event) => {
        const customEvent = e as CustomEvent;
        if (customEvent.detail && customEvent.detail.projectId === selectedProjectId && customEvent.detail.data) {
          applyDocs(customEvent.detail.data);
        }
      };

      window.addEventListener('atasilabs_document_updated', handleDocUpdateEvent);
      return () => {
        window.removeEventListener('atasilabs_document_updated', handleDocUpdateEvent);
      };
    }
  }, [selectedProjectId, projects]);

  const isSignedByAtasilabs = (doc: any) =>
    Boolean(doc?.party1Signature?.signatureBase64 || doc?.party1Signature?.auditTrail);

  const visibleDocTabs = [
    { id: 'CIF', label: '1. CIF Intake', color: '#64748b', data: cifData },
    { id: 'RSD', label: '2. RSD Spec', color: '#06b6d4', data: rsdData },
    { id: 'MOU', label: '3. MoU Kontrak', color: '#f59e0b', data: mouData },
    { id: 'SPK', label: '4. SPK Freelancer', color: '#3b82f6', internalOnly: true, data: spkData },
    { id: 'QA', label: '5. QA & UAT', color: '#ec4899', data: qaData },
    { id: 'BAST', label: '6. BAST Selesai', color: '#10b981', data: bastData },
  ].filter((doc) => {
    if (isClientRole && (doc.internalOnly || !isSignedByAtasilabs(doc.data))) return false;
    if (isFreelancerRole && !['RSD', 'SPK', 'QA'].includes(doc.id)) return false;
    return true;
  });

  // Ensure client cannot stay on an unsigned document tab
  useEffect(() => {
    if (isClientRole && isDocsLoaded && visibleDocTabs.length > 0) {
      if (!visibleDocTabs.some((d) => d.id === activeDocType)) {
        const firstId = visibleDocTabs[0].id as any;
        setActiveDocType(firstId);
        setSelectedDocumentType(firstId);
      }
    }
  }, [isClientRole, isDocsLoaded, activeDocType, cifData, rsdData, mouData, qaData, bastData]);

  // Active document for preview
  const getActiveDocData = () => {
    switch (activeDocType) {
      case 'CIF':
        return cifData;
      case 'RSD':
        return rsdData;
      case 'MOU':
        return mouData;
      case 'SPK':
        return spkData;
      case 'BAST':
        return bastData;
      case 'QA':
        return qaData;
    }
  };

  const handleSaveDocument = (type: 'CIF' | 'RSD' | 'MOU' | 'SPK' | 'BAST' | 'QA', data: any) => {
    const docKey = type.toLowerCase();
    const proj = projects.find((p) => p.id === selectedProjectId);

    // 1. Update React State
    switch (type) {
      case 'CIF':
        setCifData(data);
        break;
      case 'RSD':
        setRsdData(data);
        if (proj) {
          const syncedQa = generateQAFromRSD(data, proj, qaData);
          setQaData(syncedQa);
        }
        break;
      case 'MOU':
        setMouData(data);
        break;
      case 'SPK':
        setSpkData(data);
        break;
      case 'BAST':
        setBastData(data);
        break;
      case 'QA':
        setQaData(data);
        break;
    }

    // 2. Persist to Database API for selectedProjectId
    try {
      const updatedDocs = {
        cif: type === 'CIF' ? data : cifData,
        rsd: type === 'RSD' ? data : rsdData,
        mou: type === 'MOU' ? data : mouData,
        spk: type === 'SPK' ? data : spkData,
        bast: type === 'BAST' ? data : bastData,
        qa: type === 'QA' ? data : qaData,
        [docKey]: data,
      };

      if (type === 'RSD' && proj) {
        updatedDocs.qa = generateQAFromRSD(data, proj, qaData);
      }

      fetch('/api/documents', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId: selectedProjectId, data: updatedDocs }),
      }).catch((e) => console.error('Document DB save error:', e));

      try {
        supabase.channel('public_realtime_db_changes').send({
          type: 'broadcast',
          event: 'DOCUMENT_UPDATE',
          payload: { projectId: selectedProjectId, data: updatedDocs },
        });
      } catch (bErr) {}
    } catch (e) {
      console.error(e);
    }

    showNotification(`Dokumen ${type} berhasil diperbarui & disimpan ke database!`, 'success');
  };

  const handleSyncQAFromRSD = () => {
    const proj = projects.find((p) => p.id === selectedProjectId);
    if (!proj) return;

    const freshQa = generateQAFromRSD(rsdData, proj);
    setQaData(freshQa);

    const updatedDocs = {
      cif: cifData,
      rsd: rsdData,
      mou: mouData,
      spk: spkData,
      bast: bastData,
      qa: freshQa,
    };

    fetch('/api/documents', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId: selectedProjectId, data: updatedDocs }),
    }).catch((e) => console.error('Document DB save error:', e));

    showNotification(`Dokumen QA berhasil di-sync ulang 100% dari spesifikasi RSD (${rsdData.functionalFeatures?.length || 0} fitur)!`, 'success');
  };

  const handlePrintDocument = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  const handleCopyDocSummary = () => {
    const doc = getActiveDocData() as any;
    if (!doc) return;
    let summaryText = '';
    if (activeDocType === 'CIF') {
      summaryText = `[CLIENT INTAKE FORM (CIF)]\nNo: ${doc.docNumber}\nKlien: ${doc.clientName}\nPIC: ${doc.picName}\nKontak: ${doc.contact}\nTier: ${doc.tier}\nBudget: Rp ${doc.estimatedBudget?.toLocaleString('id-ID')}\nTarget Launch: ${doc.targetLaunchDate}`;
    } else {
      summaryText = `[DOKUMEN ${activeDocType}]\nKlien: ${doc.clientName || ''}\nTanggal: ${doc.date || doc.issueDate || ''}`;
    }
    try {
      navigator.clipboard.writeText(summaryText);
      showNotification(`Ringkasan teks ${activeDocType} berhasil disalin ke clipboard!`, 'success');
    } catch {
      showNotification('Gagal menyalin teks ke clipboard', 'error');
    }
  };

  const handleOpenSignatureDialog = (party: 'Pihak Pertama' | 'Pihak Kedua') => {
    setSigPartyTarget(party);
    setIsSigDialogOpen(true);
  };

  const handleSaveSignature = (sigData: DigitalSignatureData) => {
    const currentDoc = getActiveDocData() as any;
    if (!currentDoc) return;

    const isParty1 = sigPartyTarget === 'Pihak Pertama';
    const updatedDoc: any = {
      ...currentDoc,
      [isParty1 ? 'party1Signature' : 'party2Signature']: sigData,
    };

    const newName = sigData.auditTrail?.signedBy;
    const newRole = sigData.auditTrail?.signerRole;

    if (newName) {
      if (activeDocType === 'MOU' || activeDocType === 'BAST') {
        if (isParty1) {
          updatedDoc.atasilabsPic = newName;
          if (newRole) updatedDoc.atasilabsRole = newRole;
        } else {
          updatedDoc.clientPic = newName;
          if (newRole) updatedDoc.clientRole = newRole;
        }
      } else if (activeDocType === 'SPK') {
        if (isParty1) {
          updatedDoc.atasilabsPic = newName;
          if (newRole) updatedDoc.atasilabsRole = newRole;
        } else {
          updatedDoc.freelancerName = newName;
        }
      } else if (activeDocType === 'CIF') {
        if (isParty1) updatedDoc.adminName = newName;
        else updatedDoc.picName = newName;
      } else if (activeDocType === 'RSD') {
        if (isParty1) updatedDoc.authorITLead = newName;
        else updatedDoc.freelancerName = newName;
      } else if (activeDocType === 'QA') {
        if (isParty1) updatedDoc.qaLeadName = newName;
        else updatedDoc.clientPic = newName;
      }
    }

    handleSaveDocument(activeDocType, updatedDoc);
    showNotification(`Tanda Tangan Canvas & Audit Trail (${sigPartyTarget}) tersimpan di ${activeDocType}!`, 'success');
  };

  const getSignerDefaultInfo = () => {
    const doc = getActiveDocData() as any;
    if (sigPartyTarget === 'Pihak Pertama') {
      return {
        name: doc?.party1Signature?.auditTrail?.signedBy || doc?.atasilabsPic || doc?.adminName || doc?.authorITLead || doc?.qaLeadName || 'Cecep Fahmidin',
        role: doc?.party1Signature?.auditTrail?.signerRole || doc?.atasilabsRole || (activeDocType === 'QA' ? 'QA Lead / Tech Lead' : 'Founder & CEO Atasilabs'),
      };
    } else {
      if (activeDocType === 'SPK') {
        return {
          name: doc?.party2Signature?.auditTrail?.signedBy || doc?.freelancerName || 'Rian Hidayat',
          role: doc?.party2Signature?.auditTrail?.signerRole || 'Senior Full-Stack Freelancer (Mitra Developer)',
        };
      }
      return {
        name: doc?.party2Signature?.auditTrail?.signedBy || doc?.clientPic || doc?.picName || 'Budi Santoso',
        role: doc?.party2Signature?.auditTrail?.signerRole || doc?.clientRole || doc?.picRole || 'Direktur / Penanggung Jawab Klien',
      };
    }
  };

  const handleResetDocumentToDefault = () => {
    const proj = projects.find((p) => p.id === selectedProjectId);
    if (!proj) return;

    const autoDocs = generateAutoDocumentsForProject(proj);
    setCifData(autoDocs.cif);
    setRsdData(autoDocs.rsd);
    setMouData(autoDocs.mou);
    setSpkData(autoDocs.spk);
    setBastData(autoDocs.bast);
    setQaData(autoDocs.qa);

    fetch('/api/documents', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId: selectedProjectId, data: autoDocs }),
    }).catch((e) => console.error('Document DB reset error:', e));

    showNotification(`Seluruh dokumen untuk ${proj.clientName} dikembalikan ke standar otomatis!`, 'info');
  };

  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const selectedProjObj = projects.find((p) => p.id === selectedProjectId);
  const signerInfo = getSignerDefaultInfo();

  if (!isMounted) {
    return (
      <Box sx={{ width: '100%', p: 4, textAlign: 'center' }}>
        <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>
          Memuat Dokumen & Administrasi Proyek...
        </Typography>
      </Box>
    );
  }

  if (projects.length === 0) {
    return (
      <Box sx={{ width: '100%', p: 2 }}>
        <Paper
          elevation={0}
          sx={{
            p: 5,
            textAlign: 'center',
            borderRadius: 3.5,
            border: `1px dashed ${theme.palette.divider}`,
            backgroundColor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.01)' : 'rgba(0,0,0,0.01)',
          }}
        >
          <DescriptionIcon sx={{ fontSize: 56, color: 'text.disabled', mb: 2 }} />
          <Typography variant="h6" sx={{ fontWeight: 800, mb: 1 }}>
            Tidak Ada Dokumen Terkait Klien
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 500, mx: 'auto' }}>
            Belum ada proyek aktif terdaftar untuk akun <strong>{currentUser?.email}</strong>. Dokumen operasional (CIF, RSD, MoU, SPK, BAST) akan otomatis tampil di sini saat proyek Anda diproses oleh tim.
          </Typography>
        </Paper>
      </Box>
    );
  }

  return (
    <Box sx={{ width: '100%' }}>
      {/* Title Header */}
      <Box sx={{ mb: 3 }}>
        <Typography variant="h5" sx={{ fontWeight: 800, color: 'text.primary', mb: 0.5, fontSize: { xs: '1.1rem', sm: '1.3rem', md: '1.5rem' } }}>
          Hub Dokumen & Generator Administrasi Proyek
        </Typography>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mt: 1 }}>
          <Chip
            icon={<SecurityIcon sx={{ fontSize: '16px !important' }} />}
            label="Tanda Tangan Digital (Canvas & Audit Trail)"
            color="success"
            size="small"
            sx={{ fontWeight: 700, fontSize: '0.72rem' }}
          />
          <Typography variant="caption" color="text.secondary">
            Mendukung coretan tanda tangan visual + stempel waktu, IP address, & verifikasi metadata UU ITE.
          </Typography>
        </Box>
      </Box>

      {/* Main Document Generator Container */}
      <Box>
        <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2.5 }, mb: 3, borderRadius: 3 }}>
          {/* Project Selection Banner */}
          <Grid container spacing={2} alignItems="center" sx={{ mb: 2 }}>
            <Grid item xs={12} sm={5}>
              <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 0.5 }}>
                Pilih Proyek Klien (Dokumen Auto-Gen):
              </Typography>
              <TextField
                select
                fullWidth
                size="small"
                value={selectedProjectId}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedProjectId(val);
                  setSelectedDocumentProjectId(val);
                }}
              >
                {projects.map((proj) => (
                  <MenuItem key={proj.id} value={proj.id}>
                    {proj.clientName} — {proj.title}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>

            <Grid item xs={12} sm={7} textAlign={{ sm: 'right' }}>
              <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 1, justifyContent: { xs: 'stretch', sm: 'flex-end' }, mt: { xs: 1.5, sm: 2.5 } }}>
                {!isClientRole && !isFreelancerRole && activeDocType === 'QA' && (
                  <Button
                    variant="outlined"
                    color="secondary"
                    size="small"
                    startIcon={<SyncIcon />}
                    onClick={handleSyncQAFromRSD}
                    sx={{ fontWeight: 700, width: { xs: '100%', sm: 'auto' }, py: { xs: 0.8, sm: 0.5 } }}
                  >
                    Sync RSD
                  </Button>
                )}
                {!isClientRole && !isFreelancerRole && (
                  <Button
                    variant="outlined"
                    color="primary"
                    size="small"
                    startIcon={<DrawIcon />}
                    onClick={() => handleOpenSignatureDialog('Pihak Pertama')}
                    sx={{ fontWeight: 700, width: { xs: '100%', sm: 'auto' }, py: { xs: 0.8, sm: 0.5 } }}
                  >
                    {activeDocType === 'CIF' ? 'TTD Admin' : 'TTD 1 (Atasilabs)'}
                  </Button>
                )}
                {(activeDocType === 'SPK' || (!isFreelancerRole && activeDocType !== 'CIF' && activeDocType !== 'RSD')) && (
                  <Button
                    variant="outlined"
                    color="success"
                    size="small"
                    startIcon={<DrawIcon />}
                    onClick={() => handleOpenSignatureDialog('Pihak Kedua')}
                    sx={{ fontWeight: 700, width: { xs: '100%', sm: 'auto' }, py: { xs: 0.8, sm: 0.5 } }}
                  >
                    {activeDocType === 'SPK' ? 'Tanda Tangan Freelancer (SPK)' : isClientRole ? `Tanda Tangan Klien (${activeDocType})` : 'TTD 2 (Klien)'}
                  </Button>
                )}
                <Button
                  variant="contained"
                  color="warning"
                  size="small"
                  startIcon={<PrintIcon />}
                  onClick={handlePrintDocument}
                  sx={{ fontWeight: 700, width: { xs: '100%', sm: 'auto' }, py: { xs: 0.8, sm: 0.5 } }}
                >
                  Cetak (A4)
                </Button>
                {!isClientRole && !isFreelancerRole && (
                  <Button
                    variant="contained"
                    color="primary"
                    size="small"
                    startIcon={<EditIcon />}
                    onClick={() => setIsFormOpen(true)}
                    sx={{ fontWeight: 700, width: { xs: '100%', sm: 'auto' }, py: { xs: 0.8, sm: 0.5 } }}
                  >
                    Edit Form ({activeDocType})
                  </Button>
                )}
              </Box>
            </Grid>
          </Grid>

          {selectedProjObj && (
            <Alert severity="info" sx={{ mb: 2, fontSize: '0.78rem', py: 0.5 }}>
              Dokumen saat ini untuk <strong>{selectedProjObj.clientName}</strong> ({selectedProjObj.title} — Budget: Rp {selectedProjObj.budget?.toLocaleString('id-ID')}). Seluruh tanda tangan digital & kustomisasi tersimpan permanen per proyek.
            </Alert>
          )}

          <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1 }}>
            Pilih Dokumen Administrasi Operasional:
          </Typography>
          <Grid container spacing={{ xs: 1, sm: 1.5 }}>
            {visibleDocTabs.map((doc) => (
                <Grid item xs={6} sm={4} md={2} key={doc.id}>
                  <Button
                    fullWidth
                    variant={activeDocType === doc.id ? 'contained' : 'outlined'}
                    onClick={() => {
                      setActiveDocType(doc.id as any);
                      setSelectedDocumentType(doc.id as any);
                    }}
                    sx={{
                      fontWeight: 800,
                      fontSize: { xs: '0.72rem', sm: '0.78rem' },
                      py: { xs: 0.8, sm: 1 },
                      px: { xs: 0.5, sm: 1 },
                      whiteSpace: 'nowrap',
                      borderColor: doc.color,
                      bgcolor: activeDocType === doc.id ? doc.color : 'transparent',
                      color: activeDocType === doc.id ? '#fff' : 'text.primary',
                      '&:hover': {
                        bgcolor: doc.color,
                        color: '#fff',
                      },
                    }}
                  >
                    {doc.label}
                  </Button>
                </Grid>
              ))}
          </Grid>
        </Paper>

        {/* Document Preview Component */}
        {isClientRole && !isDocsLoaded ? (
          <Paper elevation={0} sx={{ p: 4, textAlign: 'center', borderRadius: 3, border: `1px dashed ${theme.palette.divider}` }}>
            <Typography variant="body2" color="text.secondary">
              Memuat status dokumen proyek...
            </Typography>
          </Paper>
        ) : isClientRole && visibleDocTabs.length === 0 ? (
          <Paper elevation={0} sx={{ p: 5, textAlign: 'center', borderRadius: 3.5, border: `1px dashed ${theme.palette.divider}` }}>
            <DescriptionIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 1.5 }} />
            <Typography variant="h6" sx={{ fontWeight: 800, mb: 0.5 }}>
              Belum Ada Dokumen Tersedia
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 480, mx: 'auto' }}>
              Dokumen proyek hanya akan ditampilkan di sini setelah resmi ditandatangani oleh pihak Atasilabs.
            </Typography>
          </Paper>
        ) : (
          <Box
            className="document-paper-wrapper"
            sx={{
              width: '100%',
              maxWidth: '100%',
              overflowX: 'auto',
              WebkitOverflowScrolling: 'touch',
              pb: 2,
            }}
          >
            <DocumentTemplates
              type={activeDocType}
              data={getActiveDocData()}
              onSignParty1={() => handleOpenSignatureDialog('Pihak Pertama')}
              onSignParty2={() => handleOpenSignatureDialog('Pihak Kedua')}
              onUpdateQA={(updatedQA) => handleSaveDocument('QA', updatedQA)}
            />
          </Box>
        )}

        {/* Form Dialog Generator */}
        <DocumentFormDialog
          open={isFormOpen}
          onClose={() => setIsFormOpen(false)}
          type={activeDocType}
          initialData={getActiveDocData()}
          onSave={handleSaveDocument}
          cifData={cifData}
        />

        {/* Signature Canvas & Audit Trail Dialog */}
        <SignatureDialog
          open={isSigDialogOpen}
          onClose={() => setIsSigDialogOpen(false)}
          onSave={handleSaveSignature}
          signerTitle={`Tanda Tangan Dokumen ${activeDocType}`}
          defaultSignerName={signerInfo.name}
          defaultSignerRole={signerInfo.role}
          partyType={sigPartyTarget}
        />
      </Box>
    </Box>
  );
};
