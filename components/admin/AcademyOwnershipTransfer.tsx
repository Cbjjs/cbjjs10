import React, { useEffect, useState } from 'react';
import { AlertTriangle, ArrowRightLeft, CheckCircle, Loader2, Search, UserCheck, X } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useSupabaseQuery } from '../../hooks/useSupabaseQuery';
import { useToast } from '../../context/ToastContext';
import {
    AcademyTransferCandidate,
    AcademyTransferResult,
    academyService
} from '../../services/academyService';

interface AcademyOwnershipTransferProps {
    academyId: string;
    academyName: string;
    currentOwnerId: string;
    isOpen: boolean;
    onClose: () => void;
    onComplete: (result: AcademyTransferResult) => void;
}

export const AcademyOwnershipTransfer: React.FC<AcademyOwnershipTransferProps> = ({
    academyId,
    academyName,
    currentOwnerId,
    isOpen,
    onClose,
    onComplete
}) => {
    const { addToast } = useToast();
    const queryClient = useQueryClient();
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedCandidate, setSelectedCandidate] = useState<AcademyTransferCandidate | null>(null);
    const [reason, setReason] = useState('');
    const [isConfirmationVisible, setIsConfirmationVisible] = useState(false);
    const [isConfirmed, setIsConfirmed] = useState(false);
    const [isTransferring, setIsTransferring] = useState(false);
    const [transferResult, setTransferResult] = useState<AcademyTransferResult | null>(null);

    useEffect(() => {
        if (isOpen) {
            setSearchTerm('');
            setSelectedCandidate(null);
            setReason('');
            setIsConfirmationVisible(false);
            setIsConfirmed(false);
            setIsTransferring(false);
            setTransferResult(null);
        }
    }, [isOpen]);

    const trimmedSearchTerm = searchTerm.trim();
    const { data: candidateQueryData, isLoading, isFetching, isError: isSearchError } =
        useSupabaseQuery<AcademyTransferCandidate[]>(
            ['academy-transfer-candidates', trimmedSearchTerm],
            async (signal) => {
                try {
                    const candidates = await academyService.searchAcademyTransferCandidates(trimmedSearchTerm, signal);
                    return { data: candidates, error: null };
                } catch (error) {
                    return { data: null, error };
                }
            },
            { enabled: isOpen && trimmedSearchTerm.length > 0 }
        );

    const isSearching = isLoading || isFetching;
    const candidates = (candidateQueryData?.data || [])
        .filter(candidate => candidate.id !== currentOwnerId)
        .slice(0, 10);

    const handleClose = () => {
        if (!isTransferring) onClose();
    };

    const handleSearchChange = (value: string) => {
        setSearchTerm(value);
        setSelectedCandidate(null);
        setIsConfirmationVisible(false);
        setIsConfirmed(false);
    };

    const handleReview = () => {
        if (!selectedCandidate || !reason.trim()) return;
        setIsConfirmationVisible(true);
        setIsConfirmed(false);
    };

    const handleTransfer = async () => {
        if (!selectedCandidate || !reason.trim() || !isConfirmed || isTransferring) return;

        setIsTransferring(true);
        try {
            const result = await academyService.transferAcademyOwnership(
                academyId,
                selectedCandidate.id,
                reason.trim()
            );

            queryClient.invalidateQueries({ queryKey: ['admin-academies'] });
            queryClient.invalidateQueries({ queryKey: ['admin-professors'] });
            queryClient.invalidateQueries({ queryKey: ['academy-transfer-candidates'] });
            setTransferResult(result);
            addToast(
                'success',
                `Transferência concluída para ${result.newOwnerName}. Certificados reatribuídos: ${result.certificatesReassigned}.`
            );
        } catch (error: any) {
            addToast('error', error?.message || 'Não foi possível transferir a administração da academia.');
        } finally {
            setIsTransferring(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div
            className="fixed inset-0 z-[10000] flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm animate-fadeIn"
            role="dialog"
            aria-modal="true"
            aria-labelledby="academy-transfer-title"
            onClick={event => {
                if (event.target === event.currentTarget && !isTransferring) onClose();
            }}
        >
            <div className="relative my-auto max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[2rem] border border-gray-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-800">
                <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-gray-100 bg-white/95 p-6 backdrop-blur dark:border-slate-700 dark:bg-slate-800/95">
                    <div>
                        <div className="flex items-center gap-3">
                            <div className="rounded-xl bg-blue-50 p-2 text-cbjjs-blue dark:bg-blue-900/30">
                                <ArrowRightLeft size={20} />
                            </div>
                            <div>
                                <h2 id="academy-transfer-title" className="font-black text-base uppercase tracking-widest text-gray-900 dark:text-white">
                                    Alterar responsável
                                </h2>
                                <p className="mt-1 text-xs text-gray-500">{academyName}</p>
                            </div>
                        </div>
                        <p className="mt-4 text-xs text-gray-500">A ação será registrada e autorizada pelo servidor.</p>
                    </div>
                    <button
                        type="button"
                        onClick={handleClose}
                        disabled={isTransferring}
                        aria-label="Fechar transferência de responsável"
                        className="rounded-xl p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900 focus:outline-none focus:ring-2 focus:ring-cbjjs-blue/40 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-slate-700 dark:hover:text-white"
                    >
                        <X size={24} />
                    </button>
                </div>

                <div className="space-y-5 p-6">
                    {transferResult ? (
                        <div className="space-y-4 rounded-3xl border border-green-200 bg-green-50 p-6 dark:border-green-900/40 dark:bg-green-900/20">
                            <div className="flex items-center gap-3">
                                <CheckCircle className="text-green-600" size={24} />
                                <h4 className="font-black text-sm uppercase tracking-widest text-green-800 dark:text-green-200">
                                    Transferência concluída
                                </h4>
                            </div>
                            <p className="text-sm text-green-800 dark:text-green-200">
                                A administração de <strong>{transferResult.academyName}</strong> foi transferida para{' '}
                                <strong>{transferResult.newOwnerName}</strong>.
                            </p>
                            <div className="grid grid-cols-1 gap-3 text-xs font-bold text-green-800 dark:text-green-200 sm:grid-cols-2">
                                <span>Certificados reatribuídos: {transferResult.certificatesReassigned}</span>
                                <span>Protocolo: {transferResult.transferId}</span>
                            </div>
                            <button
                                type="button"
                                onClick={() => onComplete(transferResult)}
                                className="w-full rounded-xl bg-green-600 py-3 text-[10px] font-black uppercase tracking-widest text-white transition-colors hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500/50"
                            >
                                Concluir
                            </button>
                        </div>
                    ) : (
                        <>
                            <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase tracking-widest text-gray-400" htmlFor="academy-transfer-search">
                                    Novo responsável
                                </label>
                                <div className="relative">
                                    <Search className="absolute left-4 top-3 text-gray-400" size={18} />
                                    <input
                                        id="academy-transfer-search"
                                        type="search"
                                        value={searchTerm}
                                        onChange={event => handleSearchChange(event.target.value)}
                                        placeholder="Buscar por nome, e-mail, CPF ou matrícula"
                                        className="w-full rounded-xl border border-gray-200 bg-white py-3 pl-11 pr-4 outline-none transition-shadow focus:ring-2 focus:ring-cbjjs-blue dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                    />
                                </div>
                                {trimmedSearchTerm && isSearching && (
                                    <div className="flex items-center gap-2 text-xs text-gray-500">
                                        <Loader2 size={14} className="animate-spin" /> Buscando candidatos...
                                    </div>
                                )}
                                {trimmedSearchTerm && isSearchError && (
                                    <p className="text-xs font-bold text-red-500">Não foi possível buscar candidatos.</p>
                                )}
                                {trimmedSearchTerm && !isSearching && !isSearchError && candidates.length > 0 && (
                                    <div className="max-h-52 overflow-y-auto rounded-xl border border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-800">
                                        {candidates.map(candidate => (
                                            <button
                                                type="button"
                                                key={candidate.id}
                                                onClick={() => {
                                                    setSelectedCandidate(candidate);
                                                    setIsConfirmationVisible(false);
                                                    setIsConfirmed(false);
                                                }}
                                                className={`w-full border-b border-gray-100 px-4 py-3 text-left transition-colors last:border-b-0 hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-cbjjs-blue dark:border-slate-700 dark:hover:bg-slate-700 ${selectedCandidate?.id === candidate.id ? 'bg-blue-50 dark:bg-slate-700' : ''}`}
                                            >
                                                <span className="flex items-center gap-2 text-sm font-bold dark:text-white">
                                                    <UserCheck size={16} className="text-cbjjs-blue" />
                                                    {candidate.fullName}
                                                </span>
                                                <span className="ml-6 block truncate text-xs text-gray-500">{candidate.email}</span>
                                            </button>
                                        ))}
                                    </div>
                                )}
                                {trimmedSearchTerm && !isSearching && !isSearchError && candidates.length === 0 && (
                                    <p className="text-xs text-gray-500">Nenhum candidato encontrado.</p>
                                )}
                            </div>

                            {selectedCandidate && (
                                <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4 dark:border-blue-900/40 dark:bg-blue-900/20">
                                    <p className="text-[10px] font-black uppercase tracking-widest text-blue-500">Selecionado</p>
                                    <p className="mt-1 font-bold dark:text-white">{selectedCandidate.fullName}</p>
                                    <p className="text-xs text-gray-500">{selectedCandidate.email}</p>
                                </div>
                            )}

                            <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase tracking-widest text-gray-400" htmlFor="academy-transfer-reason">
                                    Motivo obrigatório
                                </label>
                                <textarea
                                    id="academy-transfer-reason"
                                    value={reason}
                                    onChange={event => {
                                        setReason(event.target.value);
                                        setIsConfirmationVisible(false);
                                        setIsConfirmed(false);
                                    }}
                                    rows={3}
                                    placeholder="Informe o motivo da transferência"
                                    className="w-full resize-none rounded-xl border border-gray-200 bg-white p-3 outline-none transition-shadow focus:ring-2 focus:ring-cbjjs-blue dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                />
                            </div>

                            {!isConfirmationVisible ? (
                                <div className="flex flex-col gap-3 sm:flex-row-reverse">
                                    <button
                                        type="button"
                                        onClick={handleReview}
                                        disabled={!selectedCandidate || !reason.trim()}
                                        className="w-full rounded-xl bg-cbjjs-blue py-4 text-[10px] font-black uppercase tracking-widest text-white transition-colors hover:bg-blue-800 focus:outline-none focus:ring-2 focus:ring-cbjjs-blue/50 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-1"
                                    >
                                        Revisar transferência
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleClose}
                                        className="w-full rounded-xl border border-gray-200 py-4 text-[10px] font-black uppercase tracking-widest text-gray-600 transition-colors hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-cbjjs-blue/40 dark:border-slate-700 dark:text-gray-300 dark:hover:bg-slate-700 sm:w-auto sm:px-6"
                                    >
                                        Cancelar
                                    </button>
                                </div>
                            ) : (
                                <div className="space-y-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/40 dark:bg-amber-900/20">
                                    <div className="flex items-start gap-3">
                                        <AlertTriangle className="mt-0.5 shrink-0 text-amber-600" size={18} />
                                        <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
                                            Confirme explicitamente a transferência de administração para {selectedCandidate?.fullName}.
                                        </p>
                                    </div>
                                    <label className="flex cursor-pointer items-start gap-3 text-xs font-bold text-amber-900 dark:text-amber-200">
                                        <input
                                            type="checkbox"
                                            checked={isConfirmed}
                                            onChange={event => setIsConfirmed(event.target.checked)}
                                            className="mt-0.5 h-4 w-4 accent-cbjjs-blue focus:ring-2 focus:ring-cbjjs-blue"
                                        />
                                        Confirmo que desejo transferir esta academia para o usuário selecionado.
                                    </label>
                                    <button
                                        type="button"
                                        onClick={handleTransfer}
                                        disabled={!isConfirmed || isTransferring}
                                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 py-4 text-[10px] font-black uppercase tracking-widest text-white transition-colors hover:bg-amber-700 focus:outline-none focus:ring-2 focus:ring-amber-500/50 disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                        {isTransferring && <Loader2 size={16} className="animate-spin" />}
                                        Confirmar transferência
                                    </button>
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};
