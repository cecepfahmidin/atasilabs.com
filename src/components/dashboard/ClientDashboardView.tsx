'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  Chip,
  LinearProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  useTheme,
  Avatar,
  Divider,
  Stepper,
  Step,
  StepLabel,
  Card,
  CardContent,
  Alert,
  IconButton,
  Tooltip,
  MenuItem,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  InputAdornment,
} from '@mui/material';
import Grid from '@mui/material/Grid2';
import {
  Assignment as AssignmentIcon,
  CheckCircle as CheckCircleIcon,
  Description as DescriptionIcon,
  Schedule as ScheduleIcon,
  TrendingUp as TrendingUpIcon,
  VerifiedUser as SecurityIcon,
  Launch as LaunchIcon,
  Download as DownloadIcon,
  Visibility as VisibilityIcon,
  Edit as EditIcon,
  Gesture as DrawIcon,
  WhatsApp as WhatsAppIcon,
  Email as EmailIcon,
  Lock as LockIcon,
  Check as CheckIcon,
  Computer as DeviceIcon,
  Article as ArticleIcon,
  AutoAwesome as AutoIcon,
  TaskAlt as TaskAltIcon,
  HelpOutline as HelpIcon,
  Payments as PaymentsIcon,
  Add as AddIcon,
  Delete as DeleteIcon,
  Close as CloseIcon,
  Cancel as CancelIcon,
  CloudUpload as UploadIcon,
  Receipt as ReceiptIcon,
  HourglassTop as PendingIcon,
  CalendarToday as CalendarIcon,
  WorkOutline as ProjectIcon,
  AttachMoney as MoneyIcon,
} from '@mui/icons-material';
import { useApp } from '../../context/AppContext';
import { supabase } from '../../lib/supabase';
import { ClientProject, DigitalSignatureData, DocumentType, ProjectPaymentRecord } from '../../types';
import { IPW_STAGES_LIST, IPW_STAGES_CONFIG, getStageFromProgress } from '../../lib/ipwStages';
import { isNonArchivedProject, isProjectOwnedByClient } from '../../lib/clientProjectRelation';
import { generateAutoDocumentsForProject } from '../../lib/documentGenerator';
import { SignatureDialog } from './SignatureDialog';

export const ClientDashboardView: React.FC = () => {
  const theme = useTheme();
  const {
    projects,
    currentUser,
    setDashboardTab,
    setSelectedDocumentProjectId,
    setSelectedDocumentType,
    showNotification,
    updateProject,
  } = useApp();

  const isClientRole = currentUser?.role === 'CLIENT';

  // Filter projects available to the client
  const availableProjects = useMemo(() => {
    if (isClientRole) {
      return projects.filter((p) => isProjectOwnedByClient(p, currentUser) && isNonArchivedProject(p));
    }
    return projects;
  }, [projects, currentUser, isClientRole]);

  // Selected Project State
  const [selectedProjectId, setSelectedProjectId] = useState<string>(
    availableProjects[0]?.id || ''
  );

  React.useEffect(() => {
    if (availableProjects.length > 0) {
      if (!selectedProjectId || !availableProjects.some((p) => p.id === selectedProjectId)) {
        setSelectedProjectId(availableProjects[0].id);
      }
    }
  }, [availableProjects, selectedProjectId]);

  const selectedProject: ClientProject | undefined =
    availableProjects.find((p) => p.id === selectedProjectId) || availableProjects[0];

  // Saved project documents fetched from DB (includes party1Signature / party2Signature)
  const [savedProjectDocs, setSavedProjectDocs] = useState<Record<string, any>>({});
  const [isLoadingDocs, setIsLoadingDocs] = useState(false);

  useEffect(() => {
    if (!selectedProject?.id) {
      setSavedProjectDocs({});
      return;
    }
    let cancelled = false;
    setIsLoadingDocs(true);
    fetch(`/api/documents?projectId=${selectedProject.id}`)
      .then((res) => res.json())
      .then((res) => {
        if (!cancelled) {
          setSavedProjectDocs(res?.success && res.data ? res.data : {});
        }
      })
      .catch((e) => console.error('ClientDashboard document fetch error:', e))
      .finally(() => {
        if (!cancelled) setIsLoadingDocs(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedProject?.id]);

  // Signature Dialog State
  const [signatureModal, setSignatureModal] = useState<{
    open: boolean;
    docType: DocumentType;
    docTitle: string;
  }>({
    open: false,
    docType: 'MOU',
    docTitle: 'Memorandum of Understanding (MoU)',
  });

  // Payment Dialog & Records State
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [paymentFormData, setPaymentFormData] = useState({
    date: new Date().toISOString().split('T')[0],
    amount: 0,
    stage: 'DP Tahap 1 (30%)',
    notes: '',
    status: isClientRole ? ('PENDING' as const) : ('VERIFIED' as const),
    proofUrl: '',
  });

  // Proof Modal State for viewing proof image
  const [proofPreviewModal, setProofPreviewModal] = useState<{
    open: boolean;
    payment?: ProjectPaymentRecord;
  }>({
    open: false,
  });

  const totalBudget = selectedProject?.budget || 0;
  const paymentsList = selectedProject?.payments || [];

  const verifiedPaymentsSum = useMemo(() => {
    return paymentsList
      .filter((p) => p.status === 'VERIFIED')
      .reduce((sum, p) => sum + p.amount, 0);
  }, [paymentsList]);

  const totalPaidAmount = paymentsList.length > 0 ? verifiedPaymentsSum : (selectedProject?.totalPaid || 0);
  const remainingBalance = Math.max(0, totalBudget - totalPaidAmount);
  const paymentProgressPct = totalBudget > 0 ? Math.min(100, Math.round((totalPaidAmount / totalBudget) * 100)) : 0;

  // Helper to extract termin percentage from stage name (e.g. "DP Tahap 1 (30%)" -> 30)
  const getTerminPercentage = (stageName: string): number | null => {
    const match = stageName.match(/(\d+)%/);
    if (match) {
      return parseInt(match[1], 10);
    }
    return null;
  };

  // Helper to calculate nominal based on stage percentage and total project contract value
  const calculateTerminAmount = (stageName: string, budget: number, remaining?: number): number => {
    const pct = getTerminPercentage(stageName);
    if (pct !== null && budget > 0) {
      return Math.round((budget * pct) / 100);
    }
    if (remaining !== undefined && remaining > 0) {
      return remaining;
    }
    return 0;
  };

  // Helper to determine the next intelligent stage based on recorded payments
  const getNextPaymentStage = (project?: ClientProject, fallbackStage: string = 'DP Tahap 1 (30%)'): string => {
    if (!project || !project.payments || project.payments.length === 0) {
      return 'DP Tahap 1 (30%)';
    }
    const existingStages = project.payments.map((p) => p.stage);

    const hasDP30 = existingStages.some((s) => s.includes('DP Tahap 1 (30%)') || s.includes('DP Tahap 1'));
    const hasTermin2 = existingStages.some((s) => s.includes('Tahap 2') || s.includes('Termin Progress'));
    const hasPelunasan3 = existingStages.some((s) => s.includes('Tahap 3') || s.includes('Pelunasan'));

    if (!hasDP30) return 'DP Tahap 1 (30%)';
    if (!hasTermin2) return 'Termin Progress Tahap 2 (30%)';
    if (!hasPelunasan3) return 'Pelunasan Tahap 3 (40%)';

    return 'Pembayaran Tambahan / Add-on';
  };

  const handleOpenPaymentDialog = () => {
    const smartStage = getNextPaymentStage(selectedProject, 'DP Tahap 1 (30%)');
    const defaultAmount = calculateTerminAmount(smartStage, totalBudget, remainingBalance);

    const initialStatus = isClientRole ? 'PENDING' : 'VERIFIED';
    setPaymentFormData({
      date: new Date().toISOString().split('T')[0],
      amount: defaultAmount,
      stage: smartStage,
      notes: 'Transfer Bank BRI a.n. PT AULIA INDOLAND GRUP',
      status: initialStatus,
      proofUrl: '',
    });
    setPaymentDialogOpen(true);
  };

  const handleFormStageChange = (newStage: string) => {
    const newAmount = calculateTerminAmount(newStage, totalBudget, remainingBalance);
    setPaymentFormData((prev) => ({
      ...prev,
      stage: newStage,
      amount: newAmount,
    }));
  };

  const formTerminPct = getTerminPercentage(paymentFormData.stage);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        showNotification('Ukuran file resi bukti transfer tidak boleh melebihi 5MB', 'warning');
        return;
      }

      const reader = new FileReader();
      reader.onload = (uploadEvent) => {
        const base64Str = uploadEvent.target?.result as string;
        setPaymentFormData((prev) => ({
          ...prev,
          proofUrl: base64Str,
        }));
        showNotification('Foto resi bukti transfer berhasil diunggah!', 'success');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSavePaymentRecord = () => {
    if (!selectedProject) return;
    if (!paymentFormData.amount || paymentFormData.amount <= 0) {
      showNotification('Harap masukkan nominal pembayaran yang valid (lebih dari 0)', 'warning');
      return;
    }

    const initialStatus = isClientRole ? 'PENDING' : paymentFormData.status;
    const newRecord: ProjectPaymentRecord = {
      id: `pay-${Date.now()}`,
      date: paymentFormData.date,
      amount: Number(paymentFormData.amount),
      stage: paymentFormData.stage,
      notes: paymentFormData.notes,
      status: initialStatus,
      proofUrl: paymentFormData.proofUrl || undefined,
      approvedBy: initialStatus === 'VERIFIED' ? (currentUser?.name || 'Admin') : undefined,
      approvedAt: initialStatus === 'VERIFIED' ? new Date().toLocaleString('id-ID') : undefined,
      createdAt: new Date().toISOString(),
    };

    const updatedPayments = [newRecord, ...paymentsList];
    const newTotalPaid = updatedPayments
      .filter((p) => p.status === 'VERIFIED')
      .reduce((sum, p) => sum + p.amount, 0);

    updateProject(selectedProject.id, {
      payments: updatedPayments,
      totalPaid: newTotalPaid,
    });

    setPaymentDialogOpen(false);
    if (initialStatus === 'PENDING') {
      showNotification(`Bukti pembayaran ${formatRupiah(paymentFormData.amount)} dikirim. Menunggu approval Admin!`, 'info');
    } else {
      showNotification(`Catatan pembayaran ${formatRupiah(paymentFormData.amount)} berhasil disimpan!`, 'success');
    }
  };

  const handleApprovePayment = (payId: string) => {
    if (!selectedProject) return;
    const adminName = currentUser?.name || 'Admin Atasilabs';
    const nowStr = new Date().toLocaleString('id-ID');

    const updatedPayments = paymentsList.map((p) => {
      if (p.id === payId) {
        return {
          ...p,
          status: 'VERIFIED' as const,
          approvedBy: adminName,
          approvedAt: nowStr,
        };
      }
      return p;
    });

    const newTotalPaid = updatedPayments
      .filter((p) => p.status === 'VERIFIED')
      .reduce((sum, p) => sum + p.amount, 0);

    updateProject(selectedProject.id, {
      payments: updatedPayments,
      totalPaid: newTotalPaid,
    });

    showNotification('Status Pembayaran BERHASIL DI-APPROVE & disetujui oleh Admin!', 'success');
  };

  const handleRejectPayment = (payId: string) => {
    if (!selectedProject) return;

    const updatedPayments = paymentsList.map((p) => {
      if (p.id === payId) {
        return {
          ...p,
          status: 'FAILED' as const,
        };
      }
      return p;
    });

    const newTotalPaid = updatedPayments
      .filter((p) => p.status === 'VERIFIED')
      .reduce((sum, p) => sum + p.amount, 0);

    updateProject(selectedProject.id, {
      payments: updatedPayments,
      totalPaid: newTotalPaid,
    });

    showNotification('Status Pembayaran DITOLAK / INVALID.', 'warning');
  };

  const handleDeletePaymentRecord = (payId: string) => {
    if (!selectedProject) return;
    const updatedPayments = paymentsList.filter((p) => p.id !== payId);
    const newTotalPaid = updatedPayments
      .filter((p) => p.status === 'VERIFIED')
      .reduce((sum, p) => sum + p.amount, 0);

    updateProject(selectedProject.id, {
      payments: updatedPayments,
      totalPaid: newTotalPaid,
    });

    showNotification('Catatan pembayaran berhasil dihapus', 'info');
  };

  const formatRupiah = (num: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(num || 0);
  };

  if (availableProjects.length === 0 || !selectedProject) {
    return (
      <Paper
        elevation={0}
        sx={{
          p: 5,
          textAlign: 'center',
          borderRadius: 3.5,
          border: `1px dashed ${theme.palette.divider}`,
          backgroundColor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.01)' : 'rgba(0,0,0,0.01)',
          mt: 2,
        }}
      >
        <AssignmentIcon sx={{ fontSize: 56, color: 'primary.main', mb: 2 }} />
        <Typography variant="h5" sx={{ fontWeight: 800, mb: 1 }}>
          Selamat Datang di Portal Klien Atasilabs
        </Typography>
        <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 600, mx: 'auto', mb: 2 }}>
          Saat ini belum ada proyek aktif yang sedang berjalan untuk akun <strong>{currentUser?.email}</strong>.
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Tim PM / CTO Atasilabs akan mengaitkan proyek Anda ke alur SOP 6-Stage IPW (Discovery ➔ Spec ➔ Kontrak ➔ SPK ➔ Eksekusi ➔ BAST).
        </Typography>
      </Paper>
    );
  }

  const [refreshTrigger, setRefreshTrigger] = useState(0);

  // Generate Document set for the selected project merged with DB-saved docs
  const docs = useMemo(() => {
    const auto = generateAutoDocumentsForProject(selectedProject);
    return {
      cif: savedProjectDocs?.cif || auto.cif,
      rsd: savedProjectDocs?.rsd || auto.rsd,
      mou: savedProjectDocs?.mou || auto.mou,
      spk: savedProjectDocs?.spk || auto.spk,
      bast: savedProjectDocs?.bast || auto.bast,
      qa: savedProjectDocs?.qa || auto.qa,
    };
  }, [selectedProject, savedProjectDocs, refreshTrigger]);

  const stageCfg = getStageFromProgress(selectedProject.progress, selectedProject.ipwStage);
  const activeStepIndex = IPW_STAGES_LIST.findIndex((s) => s.stage === stageCfg.stage);

  const [selectedStageStep, setSelectedStageStep] = useState<number | null>(null);
  const currentDisplayedIndex = selectedStageStep !== null ? selectedStageStep : (activeStepIndex >= 0 ? activeStepIndex : 0);
  const currentDisplayedStageCfg = IPW_STAGES_LIST[currentDisplayedIndex] || stageCfg;

  const getStageRealStatus = (index: number) => {
    const isPast = index < activeStepIndex;
    const isCurrent = index === activeStepIndex;

    switch (index) {
      case 0:
        return {
          statusText: docs.cif ? 'SELESAI (CIF Terbit & Terisi)' : 'DALAM PROSES INTAKE',
          chipColor: 'success' as const,
          docName: 'CIF (Customer Information Form)',
          isDone: true,
        };
      case 1:
        return {
          statusText: selectedProject.progress >= 30 ? 'SELESAI (Spesifikasi Fitur Disetujui)' : isCurrent ? 'SEDANG BERJALAN (Review Technical Specs)' : 'BELUM DIMULAI',
          chipColor: selectedProject.progress >= 30 ? ('success' as const) : isCurrent ? ('warning' as const) : ('default' as const),
          docName: 'RSD (Requirement Spec Document)',
          isDone: selectedProject.progress >= 30,
        };
      case 2:
        return {
          statusText: docs.mou?.party2Signature ? 'SELESAI (MoU Ditandatangani & DP Verified)' : isCurrent ? 'SEDANG BERJALAN (Menunggu TTD MoU)' : 'BELUM DIMULAI',
          chipColor: docs.mou?.party2Signature ? ('success' as const) : isCurrent ? ('warning' as const) : ('default' as const),
          docName: 'MoU (Memorandum of Understanding)',
          isDone: !!docs.mou?.party2Signature,
        };
      case 3:
        return {
          statusText: selectedProject.freelancerName || selectedProject.progress >= 60 ? `SELESAI (SPK Released: ${selectedProject.freelancerName || 'Tim Dev Atasilabs'})` : isCurrent ? 'SEDANG BERJALAN (Pendelegasian Tim)' : 'BELUM DIMULAI',
          chipColor: selectedProject.progress >= 60 ? ('success' as const) : isCurrent ? ('info' as const) : ('default' as const),
          docName: 'SPK (Surat Perintah Kerja)',
          isDone: selectedProject.progress >= 60,
        };
      case 4:
        return {
          statusText: selectedProject.progress >= 85 ? 'SELESAI (Checklist UAT & Staging Validated)' : isCurrent ? 'SEDANG BERJALAN (Sprint Coding & Testing)' : 'BELUM DIMULAI',
          chipColor: selectedProject.progress >= 85 ? ('success' as const) : isCurrent ? ('secondary' as const) : ('default' as const),
          docName: 'QA (Quality Assurance & Checklist UAT)',
          isDone: selectedProject.progress >= 85,
        };
      case 5:
        return {
          statusText: docs.bast?.party2Signature || selectedProject.progress >= 100 ? 'SELESAI (BAST Signed & Web Published)' : isCurrent ? 'SEDANG BERJALAN (Review Serah Terima BAST)' : 'BELUM DIMULAI',
          chipColor: docs.bast?.party2Signature || selectedProject.progress >= 100 ? ('success' as const) : isCurrent ? ('warning' as const) : ('default' as const),
          docName: 'BAST (Berita Acara Serah Terima)',
          isDone: !!docs.bast?.party2Signature || selectedProject.progress >= 100,
        };
      default:
        return {
          statusText: isPast ? 'SELESAI' : 'BELUM DIMULAI',
          chipColor: isPast ? ('success' as const) : ('default' as const),
          docName: '-',
          isDone: isPast,
        };
    }
  };

  const displayedRealStatus = getStageRealStatus(currentDisplayedIndex);

  const handleOpenDoc = (docType: 'CIF' | 'RSD' | 'MOU' | 'SPK' | 'BAST' | 'QA') => {
    setSelectedDocumentProjectId(selectedProject.id);
    setSelectedDocumentType(docType as any);
    setDashboardTab('documents');
  };

  const handleSignDocument = (docType: DocumentType, docTitle: string) => {
    setSignatureModal({
      open: true,
      docType,
      docTitle,
    });
  };

  // Realtime Document Update Listener
  useEffect(() => {
    const handleDocUpdateEvent = (e: Event) => {
      const customEvent = e as CustomEvent;
      if (customEvent.detail && customEvent.detail.projectId === selectedProject?.id) {
        if (customEvent.detail.data) {
          setSavedProjectDocs((prev) => ({ ...prev, ...customEvent.detail.data }));
        }
        setRefreshTrigger((prev) => prev + 1);
      }
    };
    window.addEventListener('atasilabs_document_updated', handleDocUpdateEvent);
    return () => {
      window.removeEventListener('atasilabs_document_updated', handleDocUpdateEvent);
    };
  }, [selectedProject?.id]);

  const handleSaveSignature = (sigData: DigitalSignatureData) => {
    try {
      const currentAuto = generateAutoDocumentsForProject(selectedProject);

      const docTypeKey = signatureModal.docType.toLowerCase() as 'cif' | 'rsd' | 'mou' | 'spk' | 'bast' | 'qa';
      const targetDoc = savedProjectDocs?.[docTypeKey] || currentAuto[docTypeKey];

      const newName = sigData.auditTrail?.signedBy || currentUser?.name || selectedProject.clientName;
      const newRole = sigData.auditTrail?.signerRole || currentUser?.company || 'Klien / Pihak Kedua';

      const updatedDoc = {
        ...targetDoc,
        party2Signature: sigData,
        clientPic: newName,
        clientRole: newRole,
        updatedAt: new Date().toISOString(),
      };

      const updatedProjectDocs = {
        ...savedProjectDocs,
        [docTypeKey]: updatedDoc,
      };
      setSavedProjectDocs(updatedProjectDocs);

      // ⚡ Dual Sync to Database API & Supabase Realtime Broadcast
      fetch('/api/documents', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId: selectedProject.id, data: updatedProjectDocs }),
      }).catch((e) => console.error('Document DB save error:', e));

      try {
        supabase.channel('public_realtime_db_changes').send({
          type: 'broadcast',
          event: 'DOCUMENT_UPDATE',
          payload: { projectId: selectedProject.id, data: updatedProjectDocs },
        });
      } catch (bErr) { }

      showNotification(`Tanda tangan digital ${signatureModal.docTitle} berhasil tersimpan & diverifikasi!`, 'success');
      setSignatureModal((prev) => ({ ...prev, open: false }));
      setRefreshTrigger((prev) => prev + 1);
    } catch (e) {
      console.error(e);
      showNotification('Gagal menyimpan tanda tangan digital.', 'error');
    }
  };

  // Helper: only show docs on client dashboard once signed by Atasilabs (party1Signature)
  const isSignedByAtasilabs = (doc: any) =>
    Boolean(doc?.party1Signature?.signatureBase64 || doc?.party1Signature?.auditTrail);

  // Status documents check
  const documentList = [
    {
      type: 'CIF' as DocumentType,
      code: 'CIF',
      title: 'Client Intake Form (CIF)',
      desc: 'Spesifikasi awal kebutuhan, target launching, dan paket layanan',
      data: docs.cif,
      party1Signed: isSignedByAtasilabs(docs.cif),
      party2Signed: !!docs.cif?.party2Signature,
    },
    {
      type: 'RSD' as DocumentType,
      code: 'RSD',
      title: 'Requirement Specification Document (RSD)',
      desc: 'Spesifikasi teknis, daftar fitur fungsional, dan arsitektur',
      data: docs.rsd,
      party1Signed: isSignedByAtasilabs(docs.rsd),
      party2Signed: !!docs.rsd?.party2Signature,
    },
    {
      type: 'MOU' as DocumentType,
      code: 'MOU',
      title: 'Memorandum of Understanding (MoU)',
      desc: 'Surat perjanjian kerja sama, nilai investasi, dan skema pembayaran',
      data: docs.mou,
      party1Signed: isSignedByAtasilabs(docs.mou),
      party2Signed: !!docs.mou?.party2Signature,
      requiresSignature: true,
    },
    {
      type: 'QA' as DocumentType,
      code: 'QA',
      title: 'Quality Assurance & UAT Checklist Report',
      desc: 'Laporan pengujian fitur, security RLS policies, dan kriteria UAT',
      data: docs.qa,
      party1Signed: isSignedByAtasilabs(docs.qa),
      party2Signed: !!docs.qa?.party2Signature,
    },
    {
      type: 'BAST' as DocumentType,
      code: 'BAST',
      title: 'Berita Acara Serah Terima (BAST)',
      desc: 'Dokumen serah terima aset digital, link staging, dan akses admin',
      data: docs.bast,
      party1Signed: isSignedByAtasilabs(docs.bast),
      party2Signed: !!docs.bast?.party2Signature,
      requiresSignature: true,
    },
  ];

  // Hide documents that have not been signed by Atasilabs yet
  const visibleDocumentList = documentList.filter((d) => d.party1Signed);

  const signatureRequiredDocs = visibleDocumentList.filter((d) => d.requiresSignature);
  const signedDocs = signatureRequiredDocs.filter((d) => d.party2Signed);
  const pendingDocs = signatureRequiredDocs.filter((d) => !d.party2Signed);
  const pendingSignatureDoc = visibleDocumentList.find((d) => d.requiresSignature && !d.party2Signed);

  return (
    <Box sx={{ width: '100%' }}>
      {/* Client Welcome Banner & Project Selector */}
      <Paper
        elevation={0}
        sx={{
          p: { xs: 2.5, md: 3.5 },
          borderRadius: 3.5,
          background:
            theme.palette.mode === 'dark'
              ? 'linear-gradient(135deg, rgba(16, 185, 129, 0.15) 0%, rgba(15, 23, 42, 0.95) 100%)'
              : 'linear-gradient(135deg, rgba(16, 185, 129, 0.1) 0%, rgba(255, 255, 255, 0.95) 100%)',
          border: `1px solid ${theme.palette.divider}`,
          mb: 3.5,
        }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2 }}>
          <Box sx={{ flexGrow: 1, minWidth: 280 }}>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
              <Chip
                icon={<SecurityIcon sx={{ fontSize: '14px !important' }} />}
                label="PORTAL RESMI KLIEN ATASILABS (UU ITE VERIFIED)"
                size="small"
                color="success"
                sx={{ fontWeight: 800, fontSize: '0.68rem' }}
              />
              {!isClientRole && (
                <Chip
                  label="Mode Preview Admin"
                  size="small"
                  color="warning"
                  variant="outlined"
                  sx={{ fontWeight: 700, fontSize: '0.65rem' }}
                />
              )}
            </Stack>

            <Typography variant="h5" sx={{ fontWeight: 800, color: 'text.primary', mb: 0.5, fontSize: { xs: '1.2rem', sm: '1.4rem', md: '1.5rem' } }}>
              Selamat Datang, {currentUser?.name || selectedProject.clientName}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 720 }}>
              Pantau progres pengerjaan proyek, cetak salinan resmi dokumen legal (CIF, RSD, MoU, BAST), dan lakukan penandatanganan elektronik berkeabsahan hukum.
            </Typography>
          </Box>

          {/* Project Switcher Dropdown */}
          <Paper
            variant="outlined"
            sx={{
              p: 1.5,
              borderRadius: 3,
              backgroundColor: theme.palette.background.paper,
              minWidth: 260,
              maxWidth: '100%',
            }}
          >
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>
              PILIH PROYEK AKTIF KLIEN:
            </Typography>
            <TextField
              select
              fullWidth
              size="small"
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            >
              {availableProjects.map((p) => (
                <MenuItem key={p.id} value={p.id}>
                  <Box>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                      {p.title}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" display="block">
                      {p.clientName} ({p.progress}% | {p.status})
                    </Typography>
                  </Box>
                </MenuItem>
              ))}
            </TextField>
          </Paper>
        </Box>
      </Paper>

      {/* Action Required Banner: Document Signature Callout */}
      {pendingSignatureDoc && (
        <Alert
          severity="warning"
          icon={<DrawIcon color="warning" />}
          sx={{
            borderRadius: 3.5,
            mb: 3.5,
            border: '1px solid rgba(245, 158, 11, 0.4)',
            backgroundColor: theme.palette.mode === 'dark' ? 'rgba(245, 158, 11, 0.1)' : 'rgba(251, 191, 36, 0.15)',
            '& .MuiAlert-message': { width: '100%' },
          }}
        >
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 800, color: 'warning.main' }}>
                ✍️ TINDAKAN DIPERLUKAN: Tanda Tangan Dokumen {pendingSignatureDoc.code} Online
              </Typography>
              <Typography variant="body2" sx={{ fontSize: '0.84rem' }}>
                Dokumen <strong>{pendingSignatureDoc.title}</strong> membutuhkan verifikasi tanda tangan digital dari Anda (Pihak Kedua). Penandatanganan dilakukan aman di browser dengan audit trail UU ITE.
              </Typography>
            </Box>
            <Button
              variant="contained"
              color="warning"
              startIcon={<DrawIcon />}
              onClick={() => handleSignDocument(pendingSignatureDoc.type, pendingSignatureDoc.title)}
              sx={{ fontWeight: 800, borderRadius: 2.5, px: 2.5 }}
            >
              Tanda Tangan {pendingSignatureDoc.code} Sekarang
            </Button>
          </Box>
        </Alert>
      )}

      {/* Overview Metrics Cards for Selected Project */}
      <Grid container spacing={2.5} sx={{ mb: 3.5 }}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Paper
            elevation={0}
            sx={{
              p: 2.5,
              borderRadius: 3,
              border: `1px solid ${theme.palette.divider}`,
              backgroundColor: theme.palette.background.paper,
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5 }}>
              <Typography variant="subtitle2" color="text.secondary" sx={{ fontWeight: 700, fontSize: '0.8rem' }}>
                Progres Pengerjaan
              </Typography>
              <Box sx={{ p: 1, borderRadius: 2, bgcolor: 'rgba(16, 185, 129, 0.15)' }}>
                <TrendingUpIcon sx={{ color: '#10b981' }} />
              </Box>
            </Box>
            <Typography variant="h4" sx={{ fontWeight: 800, mb: 1, color: '#10b981' }}>
              {selectedProject.progress}%
            </Typography>
            <LinearProgress
              variant="determinate"
              value={selectedProject.progress}
              sx={{ height: 8, borderRadius: 4, bgcolor: 'rgba(16, 185, 129, 0.2)', mb: 1 }}
            />
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
              Tahap: {stageCfg.label}
            </Typography>
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Paper
            elevation={0}
            sx={{
              p: 2.5,
              borderRadius: 3,
              border: `1px solid ${theme.palette.divider}`,
              backgroundColor: theme.palette.background.paper,
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5 }}>
              <Typography variant="subtitle2" color="text.secondary" sx={{ fontWeight: 700, fontSize: '0.8rem' }}>
                Nilai Investasi & Pembayaran
              </Typography>
              <Box sx={{ p: 1, borderRadius: 2, bgcolor: 'rgba(245, 158, 11, 0.15)' }}>
                <AssignmentIcon sx={{ color: theme.palette.primary.main }} />
              </Box>
            </Box>
            <Typography variant="h5" sx={{ fontWeight: 800, mb: 0.5, color: theme.palette.primary.main }}>
              {formatRupiah(totalBudget)}
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mt: 0.5 }}>
              <strong>Terbayar:</strong> {formatRupiah(totalPaidAmount)} ({paymentProgressPct}%)
            </Typography>
            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mt: 0.2, color: remainingBalance > 0 ? 'warning.main' : 'success.main' }}>
              <strong>Sisa:</strong> {remainingBalance > 0 ? formatRupiah(remainingBalance) : 'LUNAS ✅'}
            </Typography>
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Paper
            elevation={0}
            sx={{
              p: 2.5,
              borderRadius: 3,
              border: `1px solid ${theme.palette.divider}`,
              backgroundColor: theme.palette.background.paper,
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5 }}>
              <Typography variant="subtitle2" color="text.secondary" sx={{ fontWeight: 700, fontSize: '0.8rem' }}>
                Status Tanda Tangan Dokumen
              </Typography>
              <Box
                sx={{
                  p: 1,
                  borderRadius: 2,
                  bgcolor:
                    signatureRequiredDocs.length > 0 && signedDocs.length === signatureRequiredDocs.length
                      ? 'rgba(16, 185, 129, 0.15)'
                      : 'rgba(245, 158, 11, 0.15)',
                }}
              >
                <DescriptionIcon
                  sx={{
                    color:
                      signatureRequiredDocs.length > 0 && signedDocs.length === signatureRequiredDocs.length
                        ? '#10b981'
                        : '#f59e0b',
                  }}
                />
              </Box>
            </Box>
            <Typography
              variant="h4"
              sx={{
                fontWeight: 800,
                mb: 0.5,
                color:
                  signatureRequiredDocs.length > 0 && signedDocs.length === signatureRequiredDocs.length
                    ? '#10b981'
                    : '#f59e0b',
              }}
            >
              {signedDocs.length} / {signatureRequiredDocs.length}
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mt: 0.5, lineHeight: 1.3 }}>
              <strong>Sudah TTD:</strong> {signedDocs.map((d) => d.code).join(', ') || 'Belum ada'}
            </Typography>
            <Typography
              variant="caption"
              sx={{
                fontWeight: 700,
                display: 'block',
                mt: 0.3,
                lineHeight: 1.3,
                color:
                  signatureRequiredDocs.length === 0
                    ? 'text.secondary'
                    : pendingDocs.length > 0
                    ? '#f59e0b'
                    : '#10b981',
              }}
            >
              {signatureRequiredDocs.length === 0
                ? 'Menunggu TTD pihak Atasilabs'
                : <><strong>Wajib TTD:</strong> {pendingDocs.map((d) => d.code).join(', ') || 'Lengkap ✅'}</>}
            </Typography>
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Paper
            elevation={0}
            sx={{
              p: 2.5,
              borderRadius: 3,
              border: `1px solid ${theme.palette.divider}`,
              backgroundColor: theme.palette.background.paper,
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5 }}>
              <Typography variant="subtitle2" color="text.secondary" sx={{ fontWeight: 700, fontSize: '0.8rem' }}>
                Target Launching & Garansi
              </Typography>
              <Box sx={{ p: 1, borderRadius: 2, bgcolor: 'rgba(139, 92, 246, 0.15)' }}>
                <ScheduleIcon sx={{ color: '#8b5cf6' }} />
              </Box>
            </Box>
            <Typography variant="h6" sx={{ fontWeight: 800, mb: 0.5 }}>
              {selectedProject.deadline}
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block' }}>
              Garansi Maintenance: 30-90 Hari
            </Typography>
          </Paper>
        </Grid>
      </Grid>

      {/* Main Two-Column Content */}
      <Grid container spacing={3}>
        {/* Left Column: IPW 6-Stage Stepper & Document List */}
        <Grid size={{ xs: 12, lg: 8 }}>
          {/* IPW 6-Stage Progress Stepper */}
          <Paper
            elevation={0}
            sx={{
              p: 3,
              borderRadius: 3.5,
              border: `1px solid ${theme.palette.divider}`,
              backgroundColor: theme.palette.background.paper,
              mb: 3.5,
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, mb: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <AutoIcon color="primary" />
                <Typography variant="h6" sx={{ fontWeight: 800, fontSize: '1.1rem' }}>
                  Alur Pengerjaan IPW 6-Stage Framework
                </Typography>
              </Box>
              <Stack direction="row" spacing={1} alignItems="center">
                <Chip
                  label={`Tahap Aktif Proyek: ${stageCfg.shortName}`}
                  color="primary"
                  size="small"
                  sx={{ fontWeight: 800, height: 24 }}
                />
                <Chip
                  label={`${selectedProject.progress}% Selesai`}
                  color={selectedProject.progress >= 100 ? 'success' : 'info'}
                  size="small"
                  sx={{ fontWeight: 800, height: 24 }}
                />
              </Stack>
            </Box>

            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              Sistem otomatisasi alur kerja real untuk proyek <strong>{selectedProject.title}</strong> dari asesmen awal hingga penyerahan BAST. Klik pada tiap tahap untuk melihat rincian real.
            </Typography>

            <Stepper activeStep={activeStepIndex} alternativeLabel sx={{ pt: 1, pb: 2 }}>
              {IPW_STAGES_LIST.map((stepItem, index) => {
                const isCompleted = index < activeStepIndex;
                const isCurrent = index === activeStepIndex;
                const isSelected = index === (selectedStageStep !== null ? selectedStageStep : activeStepIndex);
                const stepRealStatus = getStageRealStatus(index);

                return (
                  <Step key={stepItem.stage} completed={isCompleted} onClick={() => setSelectedStageStep(index)} style={{ cursor: 'pointer' }}>
                    <StepLabel
                      StepIconProps={{
                        sx: {
                          fontSize: isSelected ? 30 : isCurrent ? 28 : 24,
                          color: isCurrent
                            ? theme.palette.primary.main
                            : isCompleted
                              ? '#10b981 !important'
                              : undefined,
                        },
                      }}
                    >
                      <Typography
                        variant="caption"
                        sx={{
                          fontWeight: isCurrent || isSelected ? 800 : isCompleted ? 700 : 500,
                          fontSize: '0.72rem',
                          color: isSelected ? theme.palette.primary.main : isCurrent ? 'text.primary' : 'text.secondary',
                          display: 'block',
                        }}
                      >
                        Stage {index + 1}
                      </Typography>
                      <Typography
                        variant="caption"
                        sx={{
                          fontWeight: isCurrent || isSelected ? 700 : 500,
                          fontSize: '0.68rem',
                          color: stepRealStatus.isDone ? '#10b981' : isCurrent ? theme.palette.primary.main : 'text.secondary',
                        }}
                      >
                        {stepItem.shortName}
                      </Typography>
                    </StepLabel>
                  </Step>
                );
              })}
            </Stepper>

            {/* Real Active Stage Details Card */}
            <Box
              sx={{
                p: 2.5,
                borderRadius: 2.5,
                backgroundColor:
                  theme.palette.mode === 'dark' ? 'rgba(255, 255, 255, 0.03)' : 'rgba(0, 0, 0, 0.02)',
                border: `1px solid ${theme.palette.divider}`,
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, mb: 1.5 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 800, color: 'primary.main', fontSize: '0.92rem' }}>
                  📋 Rincian Real Stage {currentDisplayedIndex + 1}: {currentDisplayedStageCfg.label}
                </Typography>
                <Chip
                  label={`Status: ${displayedRealStatus.statusText}`}
                  color={displayedRealStatus.chipColor}
                  size="small"
                  sx={{ fontWeight: 800 }}
                />
              </Box>

              <Grid container spacing={2} sx={{ mb: 1.5 }}>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block' }}>
                    Dokumen Berkas SOP Terkait:
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700, color: 'text.primary' }}>
                    {displayedRealStatus.docName}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block' }}>
                    Target Milestone Stage:
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700, color: 'text.primary' }}>
                    {currentDisplayedStageCfg.progressPercent}% (Progres Real Proyek: {selectedProject.progress}%)
                  </Typography>
                </Grid>
              </Grid>

              <Divider sx={{ my: 1.5 }} />

              <Typography variant="body2" sx={{ fontSize: '0.82rem', lineHeight: 1.6, color: 'text.secondary' }}>
                {currentDisplayedStageCfg.description}
              </Typography>
            </Box>
          </Paper>

          {/* Legal Documents & E-Signature Hub */}
          <Paper
            elevation={0}
            sx={{
              p: 3,
              borderRadius: 3.5,
              border: `1px solid ${theme.palette.divider}`,
              backgroundColor: theme.palette.background.paper,
              mb: 3.5,
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <DescriptionIcon color="primary" />
                <Typography variant="h6" sx={{ fontWeight: 800, fontSize: '1.1rem' }}>
                  Dokumen Legal & Tanda Tangan Elektronik
                </Typography>
              </Box>
              <Chip
                icon={<SecurityIcon sx={{ fontSize: '12px !important' }} />}
                label="UU ITE Validated"
                size="small"
                color="success"
                variant="outlined"
                sx={{ fontWeight: 700 }}
              />
            </Box>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
              Seluruh dokumen resmi terbit secara otomatis sesuai data proyek Anda. Anda dapat mencetak PDF A4 ber-kop resmi atau menandatangani secara digital.
            </Typography>

            {/* Desktop Table View */}
            <TableContainer sx={{ display: { xs: 'none', md: 'block' } }}>
              <Table size="small">
                <TableHead sx={{ bgcolor: 'action.hover' }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 700 }}>Kode & Nama Dokumen</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Status Tanda Tangan Klien</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>Aksi</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {isLoadingDocs ? (
                    <TableRow>
                      <TableCell colSpan={3} align="center" sx={{ py: 4 }}>
                        <Typography variant="body2" color="text.secondary">
                          Memuat status dokumen...
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ) : visibleDocumentList.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={3} align="center" sx={{ py: 4 }}>
                        <Typography variant="body2" color="text.secondary">
                          Belum ada dokumen yang ditandatangani oleh pihak Atasilabs. Dokumen akan tampil di sini setelah resmi ditandatangani.
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    visibleDocumentList.map((docItem) => (
                    <TableRow key={docItem.type} hover>
                      <TableCell>
                        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                          {docItem.title}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" display="block">
                          {docItem.desc}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        {docItem.party2Signed ? (
                          <Chip
                            icon={<CheckCircleIcon sx={{ fontSize: '12px !important' }} />}
                            label="Ditandatangani (Sah)"
                            size="small"
                            color="success"
                            sx={{ height: 22, fontSize: '0.68rem', fontWeight: 800 }}
                          />
                        ) : docItem.requiresSignature ? (
                          <Chip
                            icon={<DrawIcon sx={{ fontSize: '12px !important' }} />}
                            label="Perlu Tanda Tangan Online"
                            size="small"
                            color="warning"
                            sx={{ height: 22, fontSize: '0.68rem', fontWeight: 800 }}
                          />
                        ) : (
                          <Chip
                            label="Dokumen Informasi / SOP"
                            size="small"
                            variant="outlined"
                            sx={{ height: 22, fontSize: '0.68rem', fontWeight: 600 }}
                          />
                        )}
                      </TableCell>
                      <TableCell align="right">
                        <Stack direction="row" spacing={1} justifyContent="flex-end">
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<VisibilityIcon sx={{ fontSize: 14 }} />}
                            onClick={() => handleOpenDoc(docItem.type as any)}
                            sx={{ fontSize: '0.72rem', py: 0.3 }}
                          >
                            Cetak / Baca PDF
                          </Button>
                          {docItem.requiresSignature && (
                            <Button
                              size="small"
                              variant={docItem.party2Signed ? 'outlined' : 'contained'}
                              color={docItem.party2Signed ? 'success' : 'warning'}
                              startIcon={<DrawIcon sx={{ fontSize: 14 }} />}
                              onClick={() => handleSignDocument(docItem.type, docItem.title)}
                              sx={{ fontSize: '0.72rem', py: 0.3, fontWeight: 700 }}
                            >
                              {docItem.party2Signed ? 'Ubah Tanda Tangan' : 'Tanda Tangan'}
                            </Button>
                          )}
                        </Stack>
                      </TableCell>
                    </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>

            {/* Mobile Card View */}
            <Stack spacing={1.5} sx={{ display: { xs: 'flex', md: 'none' } }}>
              {isLoadingDocs ? (
                <Typography variant="body2" color="text.secondary" align="center" sx={{ py: 3 }}>
                  Memuat status dokumen...
                </Typography>
              ) : visibleDocumentList.length === 0 ? (
                <Paper
                  variant="outlined"
                  sx={{ p: 3, borderRadius: 3, textAlign: 'center', borderStyle: 'dashed' }}
                >
                  <Typography variant="body2" color="text.secondary">
                    Belum ada dokumen yang ditandatangani oleh pihak Atasilabs. Dokumen akan tampil di sini setelah resmi ditandatangani.
                  </Typography>
                </Paper>
              ) : (
                visibleDocumentList.map((docItem) => (
                <Paper
                  key={docItem.type}
                  variant="outlined"
                  sx={{
                    p: 2,
                    borderRadius: 3,
                    bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.015)',
                    border: `1px solid ${theme.palette.divider}`,
                  }}
                >
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1, gap: 1 }}>
                    <Box>
                      <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>
                        {docItem.title}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" display="block">
                        {docItem.desc}
                      </Typography>
                    </Box>
                    <Box sx={{ flexShrink: 0 }}>
                      {docItem.party2Signed ? (
                        <Chip
                          icon={<CheckCircleIcon sx={{ fontSize: '12px !important' }} />}
                          label="Ditandatangani"
                          size="small"
                          color="success"
                          sx={{ height: 22, fontSize: '0.68rem', fontWeight: 800 }}
                        />
                      ) : docItem.requiresSignature ? (
                        <Chip
                          icon={<DrawIcon sx={{ fontSize: '12px !important' }} />}
                          label="Perlu TTD"
                          size="small"
                          color="warning"
                          sx={{ height: 22, fontSize: '0.68rem', fontWeight: 800 }}
                        />
                      ) : (
                        <Chip
                          label="Info / SOP"
                          size="small"
                          variant="outlined"
                          sx={{ height: 22, fontSize: '0.68rem', fontWeight: 600 }}
                        />
                      )}
                    </Box>
                  </Box>

                  <Box sx={{ pt: 1.5, mt: 1, borderTop: `1px solid ${theme.palette.divider}`, display: 'flex', justifyContent: 'flex-end', gap: 1, flexWrap: 'wrap' }}>
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<VisibilityIcon sx={{ fontSize: 14 }} />}
                      onClick={() => handleOpenDoc(docItem.type as any)}
                      sx={{ fontSize: '0.72rem', py: 0.4, borderRadius: 2 }}
                    >
                      Cetak / Baca PDF
                    </Button>
                    {docItem.requiresSignature && (
                      <Button
                        size="small"
                        variant={docItem.party2Signed ? 'outlined' : 'contained'}
                        color={docItem.party2Signed ? 'success' : 'warning'}
                        startIcon={<DrawIcon sx={{ fontSize: 14 }} />}
                        onClick={() => handleSignDocument(docItem.type, docItem.title)}
                        sx={{ fontSize: '0.72rem', py: 0.4, fontWeight: 700, borderRadius: 2 }}
                      >
                        {docItem.party2Signed ? 'Ubah Tanda Tangan' : 'Tanda Tangan'}
                      </Button>
                    )}
                  </Box>
                </Paper>
                ))
              )}
            </Stack>
          </Paper>

          {/* Rincian & Input Pembayaran Proyek */}
          <Paper
            elevation={0}
            sx={{
              p: 3,
              borderRadius: 3.5,
              border: `1px solid ${theme.palette.divider}`,
              backgroundColor: theme.palette.background.paper,
              mb: 3.5,
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5, mb: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <PaymentsIcon color="primary" />
                <Typography variant="h6" sx={{ fontWeight: 800, fontSize: '1.1rem' }}>
                  Rincian & Catatan Transaksi Pembayaran
                </Typography>
              </Box>

              <Button
                variant="contained"
                color="primary"
                size="small"
                startIcon={<AddIcon />}
                onClick={handleOpenPaymentDialog}
                sx={{ fontWeight: 700, borderRadius: 2.5 }}
              >
                Pembayaran Baru
              </Button>
            </Box>

            {/* Financial Overview Chips Bar */}
            <Grid container spacing={2} sx={{ mb: 2.5 }}>
              <Grid size={{ xs: 12, sm: 4 }}>
                <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2.5, bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.02)' : '#f8fafc' }}>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, display: 'block' }}>
                    TOTAL NILAI KONTRAK
                  </Typography>
                  <Typography variant="h6" sx={{ fontWeight: 800, color: 'text.primary' }}>
                    {formatRupiah(totalBudget)}
                  </Typography>
                </Paper>
              </Grid>

              <Grid size={{ xs: 12, sm: 4 }}>
                <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2.5, bgcolor: 'rgba(16, 185, 129, 0.08)', borderColor: 'rgba(16, 185, 129, 0.3)' }}>
                  <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', color: '#10b981' }}>
                    TOTAL TERBAYAR ({paymentProgressPct}%)
                  </Typography>
                  <Typography variant="h6" sx={{ fontWeight: 800, color: '#10b981' }}>
                    {formatRupiah(totalPaidAmount)}
                  </Typography>
                </Paper>
              </Grid>

              <Grid size={{ xs: 12, sm: 4 }}>
                <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2.5, bgcolor: remainingBalance > 0 ? 'rgba(245, 158, 11, 0.08)' : 'rgba(16, 185, 129, 0.08)', borderColor: remainingBalance > 0 ? 'rgba(245, 158, 11, 0.3)' : 'rgba(16, 185, 129, 0.3)' }}>
                  <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', color: remainingBalance > 0 ? '#f59e0b' : '#10b981' }}>
                    SISA PELUNASAN KONTRAK
                  </Typography>
                  <Typography variant="h6" sx={{ fontWeight: 800, color: remainingBalance > 0 ? '#f59e0b' : '#10b981' }}>
                    {remainingBalance > 0 ? formatRupiah(remainingBalance) : 'LUNAS 100% ✅'}
                  </Typography>
                </Paper>
              </Grid>
            </Grid>

            {/* Payment Transactions Table */}
            {/* Desktop Table View */}
            <TableContainer component={Box} sx={{ border: `1px solid ${theme.palette.divider}`, borderRadius: 2.5, display: { xs: 'none', md: 'block' } }}>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.05)' : '#f8fafc' }}>
                    <TableCell sx={{ fontWeight: 800 }}>Tanggal</TableCell>
                    <TableCell sx={{ fontWeight: 800 }}>Tahap / Termin Pembayaran</TableCell>
                    <TableCell sx={{ fontWeight: 800 }}>Nominal (IDR)</TableCell>
                    <TableCell sx={{ fontWeight: 800 }}>Bukti Resi</TableCell>
                    <TableCell sx={{ fontWeight: 800 }}>Catatan & Ref Transfer</TableCell>
                    <TableCell sx={{ fontWeight: 800 }}>Status Approval</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 800 }}>Aksi / Verifikasi</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {paymentsList.length > 0 ? (
                    paymentsList.map((pay) => (
                      <TableRow key={pay.id} hover>
                        <TableCell sx={{ fontWeight: 700 }}>{pay.date}</TableCell>
                        <TableCell>
                          <Chip label={pay.stage} size="small" variant="outlined" color="primary" sx={{ fontWeight: 700, fontSize: '0.7rem' }} />
                        </TableCell>
                        <TableCell sx={{ fontWeight: 800, color: '#10b981' }}>
                          {formatRupiah(pay.amount)}
                        </TableCell>
                        <TableCell>
                          {pay.proofUrl ? (
                            <Button
                              size="small"
                              variant="outlined"
                              color="info"
                              startIcon={<VisibilityIcon sx={{ fontSize: 13 }} />}
                              onClick={() => setProofPreviewModal({ open: true, payment: pay })}
                              sx={{ fontSize: '0.7rem', py: 0.2, fontWeight: 700 }}
                            >
                              Lihat Resi
                            </Button>
                          ) : (
                            <Typography variant="caption" color="text.secondary" sx={{ fontStyle: 'italic' }}>
                              Tanpa Resi
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell sx={{ fontSize: '0.8rem', color: 'text.secondary' }}>
                          {pay.notes || '-'}
                        </TableCell>
                        <TableCell>
                          {pay.status === 'VERIFIED' && (
                            <Tooltip title={pay.approvedBy ? `Disetujui oleh ${pay.approvedBy} (${pay.approvedAt || pay.date})` : 'Disetujui Admin'}>
                              <Chip
                                icon={<CheckCircleIcon sx={{ fontSize: '13px !important' }} />}
                                label="DISETUJUI ✅"
                                size="small"
                                color="success"
                                sx={{ fontWeight: 800, fontSize: '0.68rem', height: 22 }}
                              />
                            </Tooltip>
                          )}
                          {pay.status === 'PENDING' && (
                            <Tooltip title="Menunggu persetujuan (approval) Admin">
                              <Chip
                                icon={<PendingIcon sx={{ fontSize: '13px !important' }} />}
                                label="PENDING ⏳"
                                size="small"
                                color="warning"
                                sx={{ fontWeight: 800, fontSize: '0.68rem', height: 22 }}
                              />
                            </Tooltip>
                          )}
                          {pay.status === 'FAILED' && (
                            <Chip
                              icon={<CancelIcon sx={{ fontSize: '13px !important' }} />}
                              label="DITOLAK ❌"
                              size="small"
                              color="error"
                              sx={{ fontWeight: 800, fontSize: '0.68rem', height: 22 }}
                            />
                          )}
                        </TableCell>
                        <TableCell align="right">
                          <Stack direction="row" spacing={0.5} justifyContent="flex-end" alignItems="center">
                            {!isClientRole && pay.status === 'PENDING' && (
                              <>
                                <Button
                                  size="small"
                                  variant="contained"
                                  color="success"
                                  startIcon={<CheckCircleIcon sx={{ fontSize: 12 }} />}
                                  onClick={() => handleApprovePayment(pay.id)}
                                  sx={{ fontSize: '0.68rem', py: 0.2, px: 1, fontWeight: 800 }}
                                >
                                  Approve
                                </Button>
                                <Button
                                  size="small"
                                  variant="outlined"
                                  color="error"
                                  startIcon={<CancelIcon sx={{ fontSize: 12 }} />}
                                  onClick={() => handleRejectPayment(pay.id)}
                                  sx={{ fontSize: '0.68rem', py: 0.2, px: 0.8, fontWeight: 700 }}
                                >
                                  Tolak
                                </Button>
                              </>
                            )}
                            <IconButton size="small" color="error" onClick={() => handleDeletePaymentRecord(pay.id)} title="Hapus">
                              <DeleteIcon fontSize="small" />
                            </IconButton>
                          </Stack>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={7} align="center" sx={{ py: 3, color: 'text.secondary' }}>
                        Belum ada riwayat transaksi pembayaran yang dicatat. Klik "+ Pembayaran Baru" di atas.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>

            {/* Mobile Card View */}
            <Stack spacing={2} sx={{ display: { xs: 'flex', md: 'none' }, mt: 2 }}>
              {paymentsList.length === 0 ? (
                <Paper variant="outlined" sx={{ p: 3, textAlign: 'center', borderRadius: 3 }}>
                  <Typography variant="body2" color="text.secondary">
                    Belum ada riwayat transaksi pembayaran yang dicatat. Klik "+ Pembayaran Baru" di atas.
                  </Typography>
                </Paper>
              ) : (
                paymentsList.map((pay) => (
                  <Paper
                    key={pay.id}
                    variant="outlined"
                    sx={{
                      p: 2,
                      borderRadius: 3,
                      border: `1px solid ${theme.palette.divider}`,
                      bgcolor: pay.status === 'PENDING'
                        ? (theme.palette.mode === 'dark' ? 'rgba(245, 158, 11, 0.06)' : '#fffbe6')
                        : (theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.01)'),
                    }}
                  >
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Typography variant="caption" sx={{ fontWeight: 800, color: 'text.secondary' }}>
                          {pay.date}
                        </Typography>
                        <Chip label={pay.stage} size="small" variant="outlined" color="primary" sx={{ fontWeight: 700, fontSize: '0.68rem', height: 20 }} />
                      </Box>
                      <Box>
                        {pay.status === 'VERIFIED' && (
                          <Chip
                            icon={<CheckCircleIcon sx={{ fontSize: '13px !important' }} />}
                            label="DISETUJUI ✅"
                            size="small"
                            color="success"
                            sx={{ fontWeight: 800, fontSize: '0.68rem', height: 22 }}
                          />
                        )}
                        {pay.status === 'PENDING' && (
                          <Chip
                            icon={<PendingIcon sx={{ fontSize: '13px !important' }} />}
                            label="PENDING ⏳"
                            size="small"
                            color="warning"
                            sx={{ fontWeight: 800, fontSize: '0.68rem', height: 22 }}
                          />
                        )}
                        {pay.status === 'FAILED' && (
                          <Chip
                            icon={<CancelIcon sx={{ fontSize: '13px !important' }} />}
                            label="DITOLAK ❌"
                            size="small"
                            color="error"
                            sx={{ fontWeight: 800, fontSize: '0.68rem', height: 22 }}
                          />
                        )}
                      </Box>
                    </Box>

                    <Box sx={{ my: 1.5, p: 1.5, borderRadius: 2, bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.03)' : '#f8fafc', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Box>
                        <Typography variant="caption" color="text.secondary" display="block">
                          Nominal Pembayaran:
                        </Typography>
                        <Typography variant="h6" sx={{ fontWeight: 900, color: '#10b981', fontSize: '1.05rem' }}>
                          {formatRupiah(pay.amount)}
                        </Typography>
                      </Box>
                      {pay.proofUrl ? (
                        <Button
                          size="small"
                          variant="outlined"
                          color="info"
                          startIcon={<VisibilityIcon sx={{ fontSize: 13 }} />}
                          onClick={() => setProofPreviewModal({ open: true, payment: pay })}
                          sx={{ fontSize: '0.72rem', py: 0.4, fontWeight: 700, borderRadius: 2 }}
                        >
                          Lihat Resi
                        </Button>
                      ) : (
                        <Typography variant="caption" color="text.secondary" sx={{ fontStyle: 'italic' }}>
                          Tanpa Resi
                        </Typography>
                      )}
                    </Box>

                    {pay.notes && (
                      <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1.5, fontStyle: 'italic' }}>
                        Catatan: {pay.notes}
                      </Typography>
                    )}

                    <Box sx={{ pt: 1, borderTop: `1px solid ${theme.palette.divider}`, display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 0.8 }}>
                      {!isClientRole && pay.status === 'PENDING' && (
                        <>
                          <Button
                            size="small"
                            variant="contained"
                            color="success"
                            startIcon={<CheckCircleIcon sx={{ fontSize: 12 }} />}
                            onClick={() => handleApprovePayment(pay.id)}
                            sx={{ fontSize: '0.68rem', py: 0.3, px: 1.2, fontWeight: 800, borderRadius: 2 }}
                          >
                            Approve
                          </Button>
                          <Button
                            size="small"
                            variant="outlined"
                            color="error"
                            startIcon={<CancelIcon sx={{ fontSize: 12 }} />}
                            onClick={() => handleRejectPayment(pay.id)}
                            sx={{ fontSize: '0.68rem', py: 0.3, px: 1, fontWeight: 700, borderRadius: 2 }}
                          >
                            Tolak
                          </Button>
                        </>
                      )}
                      <IconButton size="small" color="error" onClick={() => handleDeletePaymentRecord(pay.id)} title="Hapus">
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Box>
                  </Paper>
                ))
              )}
            </Stack>
          </Paper>
        </Grid>

        {/* Right Column: Access Control Info, Deliverable Links, Support */}
        <Grid size={{ xs: 12, lg: 4 }}>
          {/* Deliverables & Assets Links */}
          <Paper
            elevation={0}
            sx={{
              p: 3,
              borderRadius: 3.5,
              border: `1px solid ${theme.palette.divider}`,
              backgroundColor: theme.palette.background.paper,
              mb: 3,
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
              <LaunchIcon color="primary" />
              <Typography variant="h6" sx={{ fontWeight: 800, fontSize: '1.05rem' }}>
                Akses Live Staging & Penyerahan
              </Typography>
            </Box>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2, fontSize: '0.82rem' }}>
              Tautan lingkungan pengujian (staging) dan penyerahan aset digital sesuai BAST.
            </Typography>

            <Stack spacing={1.5}>
              <Paper
                variant="outlined"
                sx={{
                  p: 1.5,
                  borderRadius: 2.5,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <Box>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                    Staging App Preview
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    URL pengujian aplikasi real-time
                  </Typography>
                </Box>
                <Button
                  size="small"
                  variant="outlined"
                  endIcon={<LaunchIcon sx={{ fontSize: 14 }} />}
                  href={docs.bast?.mainUrl || docs.qa?.stagingUrl || 'https://staging.atasilabs.com'}
                  target="_blank"
                  sx={{ fontSize: '0.72rem', fontWeight: 700 }}
                >
                  Buka App
                </Button>
              </Paper>

              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <CheckIcon sx={{ color: '#10b981', fontSize: 18 }} />
                <Typography variant="body2" sx={{ fontSize: '0.82rem', fontWeight: 600 }}>
                  Akses Penyerahan Aset Digital & Garansi Maintenance
                </Typography>
              </Box>
            </Stack>
          </Paper>

          {/* Support & Direct Contact Card */}
          <Paper
            elevation={0}
            sx={{
              p: 3,
              borderRadius: 3.5,
              background:
                theme.palette.mode === 'dark'
                  ? 'linear-gradient(135deg, rgba(59, 130, 246, 0.12) 0%, rgba(15, 23, 42, 0.9) 100%)'
                  : 'linear-gradient(135deg, rgba(59, 130, 246, 0.08) 0%, rgba(255, 255, 255, 0.9) 100%)',
              border: `1px solid ${theme.palette.divider}`,
            }}
          >
            <Typography variant="subtitle1" sx={{ fontWeight: 800, mb: 0.5 }}>
              💬 Butuh Bantuan atau Diskusi Proyek?
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.82rem', mb: 2 }}>
              Tim Project Architect Atasilabs siap melayani Anda melalui WhatsApp atau email resmi.
            </Typography>

            <Stack spacing={1}>
              <Button
                fullWidth
                variant="contained"
                color="success"
                startIcon={<WhatsAppIcon />}
                href="https://wa.me/628216361428?text=Halo%20Atasilabs,%20saya%20ingin%20bertanya%20mengenai%20proyek%20saya"
                target="_blank"
                sx={{ fontWeight: 700, borderRadius: 2.5 }}
              >
                Chat Direct WhatsApp Lead
              </Button>
              <Button
                fullWidth
                variant="outlined"
                color="inherit"
                startIcon={<EmailIcon />}
                href="mailto:atasilabs@gmail.com"
                sx={{ fontWeight: 700, borderRadius: 2.5 }}
              >
                Kirim Email Dukungan
              </Button>
            </Stack>
          </Paper>
        </Grid>
      </Grid>

      {/* Form Dialog Input Pembayaran (Style LeadsView) */}
      <Dialog
        open={paymentDialogOpen}
        onClose={() => setPaymentDialogOpen(false)}
        maxWidth="md"
        fullWidth
        slotProps={{
          paper: {
            sx: {
              borderRadius: 4,
              p: 1,
              backgroundColor: theme.palette.background.paper,
              backgroundImage: 'none',
              boxShadow: '0 24px 48px rgba(0,0,0,0.2)',
            },
          },
        }}
      >
        <DialogTitle component="div" sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Avatar
              sx={{
                width: 44,
                height: 44,
                bgcolor: 'primary.main',
                boxShadow: '0 4px 14px rgba(99,102,241,0.3)',
              }}
            >
              <PaymentsIcon />
            </Avatar>
            <Box>
              <Typography variant="h6" component="h2" sx={{ fontWeight: 800, lineHeight: 1.2 }}>
                {isClientRole ? 'Upload Bukti Transfer Pembayaran' : 'Catat & Input Pembayaran Proyek'}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {isClientRole ? 'Kirimkan bukti transfer untuk verifikasi tim admin' : 'Kelola transaksi penerimaan transfer & termin pembayaran proyek'}
              </Typography>
            </Box>
          </Box>
          <IconButton onClick={() => setPaymentDialogOpen(false)} size="small" sx={{ borderRadius: 2 }}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </DialogTitle>

        <DialogContent dividers sx={{ p: 3 }}>
          <Alert severity="info" sx={{ mb: 3, borderRadius: 2.5, fontSize: '0.84rem' }}>
            Masukkan rincian pembayaran untuk proyek <strong>{selectedProject.title}</strong> ({selectedProject.clientName}). Total Kontrak: <strong>{formatRupiah(totalBudget)}</strong>.
            {formTerminPct && (
              <> Termin aktif: <strong>{paymentFormData.stage}</strong> ({formTerminPct}% = <strong>{formatRupiah(paymentFormData.amount)}</strong>).</>
            )}
          </Alert>

          <Grid container spacing={2.5}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                type="date"
                label="Tanggal Pembayaran / Transfer"
                InputLabelProps={{ shrink: true }}
                value={paymentFormData.date}
                onChange={(e) => setPaymentFormData((prev) => ({ ...prev, date: e.target.value }))}
                required
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                select
                fullWidth
                label="Tahap / Termin Pembayaran"
                value={paymentFormData.stage}
                onChange={(e) => handleFormStageChange(e.target.value)}
              >
                <MenuItem value="DP Tahap 1 (30%)">
                  DP Tahap 1 (30%) - Penandatanganan MoU {totalBudget > 0 ? `(${formatRupiah(Math.round(totalBudget * 0.3))})` : ''}
                </MenuItem>
                <MenuItem value="Termin Progress Tahap 2 (30%)">
                  Termin Progress Tahap 2 (30%) - Desain / Mid Dev {totalBudget > 0 ? `(${formatRupiah(Math.round(totalBudget * 0.3))})` : ''}
                </MenuItem>
                <MenuItem value="Pelunasan Tahap 3 (40%)">
                  Pelunasan Tahap 3 (40%) - Sebelum Live Deployment {totalBudget > 0 ? `(${formatRupiah(Math.round(totalBudget * 0.4))})` : ''}
                </MenuItem>
                <MenuItem value="DP Tahap 1 (50%)">
                  DP Tahap 1 (50%) - Tier 1-2 {totalBudget > 0 ? `(${formatRupiah(Math.round(totalBudget * 0.5))})` : ''}
                </MenuItem>
                <MenuItem value="Pelunasan Tahap 2 (50%)">
                  Pelunasan Tahap 2 (50%) - Tier 1-2 {totalBudget > 0 ? `(${formatRupiah(Math.round(totalBudget * 0.5))})` : ''}
                </MenuItem>
                <MenuItem value="Pembayaran Tambahan / Add-on">
                  Pembayaran Tambahan / Add-on {remainingBalance > 0 ? `(Sisa: ${formatRupiah(remainingBalance)})` : ''}
                </MenuItem>
              </TextField>
            </Grid>

            <Grid size={{ xs: 12, sm: isClientRole ? 12 : 6 }}>
              <TextField
                fullWidth
                type="number"
                label="Nominal Pembayaran (IDR)"
                value={paymentFormData.amount || ''}
                onChange={(e) => setPaymentFormData((prev) => ({ ...prev, amount: Number(e.target.value) }))}
                helperText={
                  formTerminPct
                    ? `Otomatis ${formTerminPct}% dari nilai proyek ${formatRupiah(totalBudget)} | Terbilang: Rp ${(paymentFormData.amount || 0).toLocaleString('id-ID')}`
                    : `Terbilang: Rp ${(paymentFormData.amount || 0).toLocaleString('id-ID')}`
                }
                slotProps={{
                  input: {
                    startAdornment: <InputAdornment position="start">Rp</InputAdornment>,
                    endAdornment: formTerminPct ? (
                      <InputAdornment position="end">
                        <Chip
                          label={`${formTerminPct}% Kontrak`}
                          size="small"
                          color="success"
                          variant="outlined"
                          sx={{ fontWeight: 800, fontSize: '0.72rem', height: 24 }}
                        />
                      </InputAdornment>
                    ) : undefined,
                  },
                }}
                required
              />
            </Grid>

            {!isClientRole && (
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  select
                  fullWidth
                  label="Status Verifikasi / Approval Admin"
                  value={paymentFormData.status}
                  onChange={(e) => setPaymentFormData((prev: any) => ({ ...prev, status: e.target.value }))}
                >
                  <MenuItem value="VERIFIED">TERVERIFIKASI / DISUTUJU (LUNAS)</MenuItem>
                  <MenuItem value="PENDING">PENDING (Menunggu Verifikasi Admin)</MenuItem>
                  <MenuItem value="FAILED">GAGAL / DITOLAK</MenuItem>
                </TextField>
              </Grid>
            )}

            {/* Upload Bukti Pembayaran Box (Style LeadsView) */}
            <Grid size={12}>
              <Paper
                elevation={0}
                sx={{
                  p: 3,
                  borderRadius: 3,
                  backgroundColor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.02)' : '#f8fafc',
                  border: `1.5px dashed ${theme.palette.divider}`,
                  textAlign: 'center',
                  transition: 'all 0.2s ease-in-out',
                  '&:hover': {
                    borderColor: theme.palette.primary.main,
                    bgcolor: theme.palette.mode === 'dark' ? 'rgba(99,102,241,0.05)' : 'rgba(99,102,241,0.02)',
                  },
                }}
              >
                <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 0.5, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1 }}>
                  <UploadIcon color="primary" fontSize="small" /> Unggah Bukti Transfer / Resi Pembayaran
                </Typography>
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 2 }}>
                  Format file PNG/JPG (Maks 5MB). Diperlukan untuk verifikasi admin.
                </Typography>

                <Button
                  variant="outlined"
                  component="label"
                  startIcon={<UploadIcon />}
                  sx={{ fontWeight: 700, borderRadius: 2.5, px: 3, py: 0.8, textTransform: 'none' }}
                >
                  Pilih Foto Resi Bukti Transfer
                  <input type="file" accept="image/*" hidden onChange={handleFileUpload} />
                </Button>

                {paymentFormData.proofUrl && (
                  <Box sx={{ mt: 2, p: 2, borderRadius: 2.5, bgcolor: theme.palette.mode === 'dark' ? 'rgba(16,185,129,0.1)' : 'rgba(16,185,129,0.05)', border: '1px solid rgba(16,185,129,0.3)', display: 'inline-block', maxWidth: '100%' }}>
                    <Typography variant="caption" sx={{ fontWeight: 700, color: '#10b981', display: 'block', mb: 1 }}>
                      ✓ Pratinjau Resi Terunggah:
                    </Typography>
                    <Box
                      component="img"
                      src={paymentFormData.proofUrl}
                      alt="Pratinjau Bukti Pembayaran"
                      sx={{ maxHeight: 160, maxWidth: '100%', objectFit: 'contain', borderRadius: 2, border: `1px solid ${theme.palette.divider}`, mx: 'auto' }}
                    />
                  </Box>
                )}
              </Paper>
            </Grid>

            <Grid size={12}>
              <TextField
                fullWidth
                multiline
                minRows={2}
                label="Catatan & Referensi Bank (No. Rekening / Ref Transfer)"
                placeholder="Contoh: Transfer Bank BRI Ref #88219 a.n. PT AULIA INDOLAND GRUP"
                value={paymentFormData.notes}
                onChange={(e) => setPaymentFormData((prev) => ({ ...prev, notes: e.target.value }))}
              />
            </Grid>
          </Grid>
        </DialogContent>

        <DialogActions sx={{ p: 2.5, px: 3, gap: 1.5 }}>
          <Button onClick={() => setPaymentDialogOpen(false)} variant="outlined" color="inherit" sx={{ fontWeight: 700, borderRadius: 2.5, px: 2.5, textTransform: 'none' }}>
            Batal
          </Button>
          <Button variant="contained" color="primary" onClick={handleSavePaymentRecord} sx={{ fontWeight: 800, borderRadius: 2.5, px: 3.5, py: 1, textTransform: 'none' }}>
            {isClientRole ? 'Kirim Bukti Pembayaran' : 'Simpan Pembayaran'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Rincian & Resi Pembayaran Modal (Exact LeadsView Detail Modal Layout) */}
      <Dialog
        open={proofPreviewModal.open}
        onClose={() => setProofPreviewModal({ open: false })}
        maxWidth="md"
        fullWidth
        slotProps={{
          paper: {
            sx: {
              borderRadius: 4,
              p: 1,
              backgroundColor: theme.palette.background.paper,
              backgroundImage: 'none',
              boxShadow: '0 24px 48px rgba(0,0,0,0.2)',
            },
          },
        }}
      >
        {proofPreviewModal.payment && (
          <>
            <DialogTitle component="div" sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Avatar
                  sx={{
                    width: 44,
                    height: 44,
                    bgcolor: 'primary.main',
                    boxShadow: '0 4px 14px rgba(99,102,241,0.3)',
                  }}
                >
                  <ReceiptIcon />
                </Avatar>
                <Box>
                  <Typography variant="h6" component="h2" sx={{ fontWeight: 800, lineHeight: 1.2 }}>
                    Rincian & Bukti Resi Pembayaran Proyek
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    ID Transaksi: #{proofPreviewModal.payment.id} &bull; Tanggal: {proofPreviewModal.payment.date}
                  </Typography>
                </Box>
              </Box>
              <IconButton onClick={() => setProofPreviewModal({ open: false })} size="small" sx={{ borderRadius: 2 }}>
                <CloseIcon fontSize="small" />
              </IconButton>
            </DialogTitle>

            <DialogContent dividers sx={{ p: 3 }}>
              {/* Payment Details 4-Card Grid (Matching LeadsView Detail Sender Grid) */}
              <Paper
                elevation={0}
                sx={{
                  p: 2.5,
                  borderRadius: 3,
                  backgroundColor:
                    theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.03)' : 'rgba(248, 250, 252, 1)',
                  border: `1px solid ${theme.palette.divider}`,
                  mb: 3,
                }}
              >
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                    gap: 2.5,
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                    <Avatar sx={{ width: 34, height: 34, bgcolor: 'rgba(99,102,241,0.1)', color: '#6366f1' }}>
                      <ProjectIcon sx={{ fontSize: 18 }} />
                    </Avatar>
                    <Box>
                      <Typography variant="caption" color="text.secondary" display="block">
                        Proyek & Klien
                      </Typography>
                      <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>
                        {selectedProject?.title || 'Proyek Klien'}
                      </Typography>
                      <Typography variant="caption" color="primary" sx={{ fontWeight: 600 }}>
                        {selectedProject?.clientName || '-'}
                      </Typography>
                    </Box>
                  </Box>

                  <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                    <Avatar sx={{ width: 34, height: 34, bgcolor: 'rgba(16,185,129,0.1)', color: '#10b981' }}>
                      <MoneyIcon sx={{ fontSize: 18 }} />
                    </Avatar>
                    <Box>
                      <Typography variant="caption" color="text.secondary" display="block">
                        Nominal Transaksi
                      </Typography>
                      <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#10b981', fontSize: '1.05rem' }}>
                        {formatRupiah(proofPreviewModal.payment.amount)}
                      </Typography>
                    </Box>
                  </Box>

                  <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                    <Avatar sx={{ width: 34, height: 34, bgcolor: 'rgba(245,158,11,0.1)', color: '#f59e0b' }}>
                      <CalendarIcon sx={{ fontSize: 18 }} />
                    </Avatar>
                    <Box>
                      <Typography variant="caption" color="text.secondary" display="block">
                        Tanggal Pembayaran
                      </Typography>
                      <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                        {proofPreviewModal.payment.date}
                      </Typography>
                    </Box>
                  </Box>

                  <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                    <Avatar sx={{ width: 34, height: 34, bgcolor: 'rgba(139,92,246,0.1)', color: '#8b5cf6' }}>
                      <AutoIcon sx={{ fontSize: 18 }} />
                    </Avatar>
                    <Box>
                      <Typography variant="caption" color="text.secondary" display="block">
                        Tahap / Termin
                      </Typography>
                      <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                        {proofPreviewModal.payment.stage}
                      </Typography>
                    </Box>
                  </Box>
                </Box>
              </Paper>

              {/* Resi Image Box (Matching LeadsView Message Box) */}
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>
                  📷 Lampiran Bukti Transfer / Resi:
                </Typography>
                {proofPreviewModal.payment.proofUrl && (
                  <Button
                    size="small"
                    component="a"
                    href={proofPreviewModal.payment.proofUrl}
                    target="_blank"
                    startIcon={<VisibilityIcon sx={{ fontSize: 14 }} />}
                    sx={{ fontSize: '0.75rem', textTransform: 'none', fontWeight: 700 }}
                  >
                    Buka Ukuran Penuh
                  </Button>
                )}
              </Box>

              <Paper
                elevation={0}
                sx={{
                  p: 2.5,
                  borderRadius: 3,
                  backgroundColor:
                    theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.02)' : '#f8fafc',
                  border: `1px solid ${theme.palette.divider}`,
                  textAlign: 'center',
                  mb: 3,
                }}
              >
                {proofPreviewModal.payment.proofUrl ? (
                  <Box
                    component="img"
                    src={proofPreviewModal.payment.proofUrl}
                    alt="Resi Bukti Pembayaran"
                    sx={{
                      maxWidth: '100%',
                      maxHeight: 380,
                      objectFit: 'contain',
                      borderRadius: 2.5,
                      boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
                      border: `1px solid ${theme.palette.divider}`,
                    }}
                  />
                ) : (
                  <Typography variant="body2" color="text.secondary" sx={{ py: 3, fontStyle: 'italic' }}>
                    Lampiran resi gambar tidak diunggah untuk transaksi ini.
                  </Typography>
                )}
              </Paper>

              {/* Status & Notes Bar (Matching LeadsView Status Selector Bar) */}
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  p: 2,
                  borderRadius: 2.5,
                  bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.02)',
                  border: `1px solid ${theme.palette.divider}`,
                  flexWrap: 'wrap',
                  gap: 1.5,
                }}
              >
                <Box sx={{ maxWidth: '60%' }}>
                  <Typography variant="caption" color="text.secondary" display="block" sx={{ fontWeight: 700 }}>
                    Catatan & Referensi Bank:
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>
                    {proofPreviewModal.payment.notes || 'Tidak ada catatan tambahan.'}
                  </Typography>
                </Box>
                <Box sx={{ textAlign: 'right' }}>
                  <Typography variant="caption" color="text.secondary" display="block" sx={{ fontWeight: 700, mb: 0.5 }}>
                    Status Approval:
                  </Typography>
                  <Chip
                    label={
                      proofPreviewModal.payment.status === 'VERIFIED'
                        ? 'VERIFIED / LUNAS'
                        : proofPreviewModal.payment.status === 'FAILED'
                          ? 'GAGAL / DITOLAK'
                          : 'PENDING VERIFIKASI'
                    }
                    size="small"
                    color={
                      proofPreviewModal.payment.status === 'VERIFIED'
                        ? 'success'
                        : proofPreviewModal.payment.status === 'FAILED'
                          ? 'error'
                          : 'warning'
                    }
                    sx={{ fontWeight: 800, fontSize: '0.75rem' }}
                  />
                </Box>
              </Box>
            </DialogContent>

            <DialogActions sx={{ p: 2.5, display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
              <Button onClick={() => setProofPreviewModal({ open: false })} variant="contained" color="primary" sx={{ borderRadius: 2.5, fontWeight: 800, px: 3, textTransform: 'none' }}>
                Tutup Rincian
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      {/* Signature Dialog Modal */}
      <SignatureDialog
        open={signatureModal.open}
        onClose={() => setSignatureModal((prev) => ({ ...prev, open: false }))}
        onSave={handleSaveSignature}
        signerTitle={`Tanda Tangan Digital ${signatureModal.docTitle}`}
        defaultSignerName={currentUser?.name || selectedProject.clientName}
        defaultSignerRole={currentUser?.company || 'Klien / Pihak Kedua'}
        partyType="Pihak Kedua"
        isSignerNameLocked={true}
      />
    </Box>
  );
};
