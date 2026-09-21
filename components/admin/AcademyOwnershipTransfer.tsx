import React, { useState } from 'react';
import { AlertTriangle, ArrowRightLeft, CheckCircle, Loader2, Search, UserCheck } from 'lucide-react';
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
    currentOwnerId: string;
    onComplete: (result: AcademyTransferResult) => void;
}

export const AcademyOwnershipTransfer: React.FC<AcademyOwnershipTransferProps> = ({
    academyId,
    currentOwnerId,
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
            { enabled: trimmedSearchTerm.length > 0 }
        );

    const isSearching = isLoading || isFetching;
    const candidates = (candidateQueryData?.data || [])
        .filter(candidate => candidate.id !== currentOwnerId)
        .slice(0, 10);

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

    if (transferResult) {
        return (
            <div className="p-6 bg-green-50 dark:bg-green-900/20 rounded-3xl border border-green-200 dark:border-green-900/40 space-y-4">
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
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-bold text-green-800 dark:text-green-200">
                    <span>Certificados reatribuídos: {transferResult.certificatesReassigned}</span>
                    <span>Protocolo: {transferResult.transferId}</span>
                </div>
                <button
                    type="button"
                    onClick={() => onComplete(transferResult)}
                    className="w-full py-3 bg-green-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-green-700 transition-colors"
                >
                    Concluir
                </button>
            </div>
        );
    }

    return (
        <div className="p-6 bg-slate-50 dark:bg-slate-900/60 rounded-3xl border border-slate-200 dark:border-slate-700 space-y-5">
            <div className="flex items-center gap-3">
                <div className="p-2 bg-white dark:bg-slate-800 rounded-xl text-cbjjs-blue shadow-sm">
                    <ArrowRightLeft size={20} />
                </div>
                <div>
                    <h4 className="font-black text-sm uppercase tracking-widest dark:text-white">Transferir administração</h4>
                    <p className="text-xs text-gray-500 mt-1">A ação será registrada e autorizada pelo servidor.</p>
                </div>
            </div>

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
                        className="w-full pl-11 pr-4 py-3 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-cbjjs-blue dark:text-white"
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
                    <div className="max-h-52 overflow-y-auto rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                        {candidates.map(candidate => (
                            <button
                                type="button"
                                key={candidate.id}
                                onClick={() => {
                                    setSelectedCandidate(candidate);
                                    setIsConfirmationVisible(false);
                                    setIsConfirmed(false);
                                }}
                                className={`w-full px-4 py-3 text-left border-b last:border-b-0 border-gray-100 dark:border-slate-700 hover:bg-blue-50 dark:hover:bg-slate-700 transition-colors ${selectedCandidate?.id === candidate.id ? 'bg-blue-50 dark:bg-slate-700' : ''}`}
                            >
                                <span className="flex items-center gap-2 text-sm font-bold dark:text-white">
                                    <UserCheck size={16} className="text-cbjjs-blue" />
                                    {candidate.fullName}
                                </span>
                                <span className="block ml-6 text-xs text-gray-500 truncate">{candidate.email}</span>
                            </button>
                        ))}
                    </div>
                )}
                {trimmedSearchTerm && !isSearching && !isSearchError && candidates.length === 0 && (
                    <p className="text-xs text-gray-500">Nenhum candidato encontrado.</p>
                )}
            </div>

            {selectedCandidate && (
                <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-2xl border border-blue-100 dark:border-blue-900/40">
                    <p className="text-[10px] font-black uppercase tracking-widest text-blue-500">Selecionado</p>
                    <p className="font-bold dark:text-white mt-1">{selectedCandidate.fullName}</p>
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
                    className="w-full p-3 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-cbjjs-blue dark:text-white resize-none"
                />
            </div>

            {!isConfirmationVisible ? (
                <button
                    type="button"
                    onClick={handleReview}
                    disabled={!selectedCandidate || !reason.trim()}
                    className="w-full py-4 bg-cbjjs-blue text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    Revisar transferência
                </button>
            ) : (
                <div className="space-y-4 p-4 bg-amber-50 dark:bg-amber-900/20 rounded-2xl border border-amber-200 dark:border-amber-900/40">
                    <div className="flex items-start gap-3">
                        <AlertTriangle className="text-amber-600 mt-0.5 shrink-0" size={18} />
                        <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
                            Confirme explicitamente a transferência de administração para {selectedCandidate?.fullName}.
                        </p>
                    </div>
                    <label className="flex items-start gap-3 text-xs font-bold text-amber-900 dark:text-amber-200 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={isConfirmed}
                            onChange={event => setIsConfirmed(event.target.checked)}
                            className="mt-0.5 h-4 w-4 accent-cbjjs-blue"
                        />
                        Confirmo que desejo transferir esta academia para o usuário selecionado.
                    </label>
                    <button
                        type="button"
                        onClick={handleTransfer}
                        disabled={!isConfirmed || isTransferring}
                        className="w-full py-4 bg-amber-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-amber-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                        {isTransferring && <Loader2 size={16} className="animate-spin" />}
                        Confirmar transferência
                    </button>
                </div>
            )}
        </div>
    );
};
