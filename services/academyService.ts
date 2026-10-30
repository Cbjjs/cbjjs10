import { supabase } from '../lib/supabase';
import { Academy, RegistrationStatus, DocumentStatus } from '../types';
import { createSignedStorageUrl } from '../utils/storage';
import { safeDbCall } from '../utils/dbResilience';

export interface AcademyWithProfile extends Academy {
    ownerProfile?: {
        fullName: string;
        email: string;
        dob: string;
        cpf: string;
        federationId?: number | null;
    }
}

export interface AcademyTransferCandidate {
    id: string;
    fullName: string;
    email: string;
}

export interface AcademyTransferResult {
    transferId: string;
    academyId: string;
    academyName: string;
    previousOwnerId: string;
    previousOwnerName: string;
    newOwnerId: string;
    newOwnerName: string;
    administratorId: string;
    administratorName: string;
    reason: string;
    certificatesReassigned: number;
    transferredAt: string;
}

const normalizeAcademyName = (value: string) => value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR')
    .replace(/[^a-z0-9]/g, '');

export const academyService = {
  // --- MÉTODOS DO PROFESSOR (USUÁRIO) ---
  
  async getMyAcademies(userId: string, signal?: AbortSignal) {
    const { data: academies, error } = await supabase
        .from('academies')
        .select('*')
        .eq('owner_id', userId)
        .eq('deleted', 'no') // Não mostra deletadas para o professor
        .order('created_at', { ascending: false })
        .abortSignal(signal!);

    if (error) throw error;

    return await Promise.all((academies || []).map(async acc => ({
        id: acc.id,
        name: acc.name,
        teamName: acc.team_name,
        ownerId: acc.owner_id,
        cnpj: acc.cnpj,
        responsibleCpf: acc.responsible_cpf,
        phone: acc.phone,
        federationId: acc.federation_id,
        address: acc.address,
        status: acc.status as RegistrationStatus,
        deleted: acc.deleted,
        blackBeltCertificate: {
            status: acc.doc_certificate_status || (acc.certificate_url ? DocumentStatus.PENDING : DocumentStatus.MISSING),
            url: await createSignedStorageUrl(acc.certificate_url, 'academy-certs'),
            rejectionReason: acc.doc_certificate_reason
        },
        identityDocument: {
            status: acc.doc_identity_status || (acc.identity_url ? DocumentStatus.PENDING : DocumentStatus.MISSING),
            url: await createSignedStorageUrl(acc.identity_url, 'academy-certs'),
            rejectionReason: acc.doc_identity_reason
        }
    }))) as Academy[];
  },

  async findSimilarActiveAcademies(name: string, excludeAcademyId?: string, signal?: AbortSignal) {
    const normalizedName = normalizeAcademyName(name);
    if (normalizedName.length < 3) return [] as Pick<Academy, 'id' | 'name'>[];

    let query = supabase
        .from('academies')
        .select('id, name')
        .eq('deleted', 'no')
        .order('name', { ascending: true });

    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query;
    if (error) throw error;

    return (data || [])
        .filter(academy => academy.id !== excludeAcademyId)
        .map(academy => ({ id: academy.id, name: academy.name }))
        .filter(academy => {
            const candidate = normalizeAcademyName(academy.name || '');
            if (candidate.length < 3) return false;
            return candidate === normalizedName || candidate.includes(normalizedName) || normalizedName.includes(candidate);
        });
  },

  async createAcademy(userId: string, data: any) {
    const academyData = {
        owner_id: userId, 
        name: data.teamName, 
        team_name: data.teamName, 
        cnpj: data.cnpj, 
        responsible_cpf: data.responsibleCpf, 
        phone: data.phone,
        address: { 
            zip: data.zip, 
            street: data.street, 
            city: data.city, 
            state: data.state, 
            number: data.number, 
            complement: data.complement 
        },
        status: 'PENDING',
        deleted: 'no'
    };

    const { data: result, error } = await supabase.from('academies').insert(academyData).select().single();
    if (error) throw error;
    return result;
  },

  async updateAcademyData(academyId: string, data: any) {
    const updateData = {
        name: data.teamName, 
        team_name: data.teamName, 
        cnpj: data.cnpj, 
        responsible_cpf: data.responsibleCpf, 
        phone: data.phone,
        address: { 
            zip: data.zip, 
            street: data.street, 
            city: data.city, 
            state: data.state, 
            number: data.number, 
            complement: data.complement 
        }
    };

    const { error } = await supabase.from('academies').update(updateData).eq('id', academyId);
    if (error) throw error;
    return true;
  },

  // --- MÉTODOS DO ADMIN ---

  async getAdminAcademies(params: {
    subTab: 'approvals' | 'all' | 'trash',
    searchTerm: string,
    page: number,
    pageSize: number,
    onlyWithCertificate?: boolean
  }) {
    const { subTab, searchTerm, page, pageSize, onlyWithCertificate } = params;
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    const trimmedSearchTerm = searchTerm.trim();
    // Se o termo tem "@", o professor está buscando pelo e-mail do dono da academia
    const isEmailSearch = trimmedSearchTerm.includes('@');

    let query = supabase
        .from('academies')
        .select(
            isEmailSearch
                ? '*, owner_profile:profiles!owner_id!inner(*)'
                : '*, owner_profile:profiles!owner_id(*)',
            { count: 'exact' }
        );

    if (trimmedSearchTerm) {
        query = isEmailSearch
            ? query.ilike('owner_profile.email', `%${trimmedSearchTerm}%`)
            : query.ilike('name', `%${trimmedSearchTerm}%`);
    }

    if (subTab === 'trash') {
        query = query.eq('deleted', 'yes');
    } else {
        query = query.eq('deleted', 'no');
        
        if (subTab === 'approvals') {
            const { data: reqData } = await supabase
                .from('academy_change_requests')
                .select('academy_id')
                .eq('status', 'PENDING');
                
            const pendingIds = reqData?.map(r => r.academy_id) || [];
            
            if (pendingIds.length > 0) {
                query = query.or(`status.eq.PENDING,id.in.(${pendingIds.join(',')})`);
            } else {
                query = query.eq('status', 'PENDING');
            }
        } else {
            query = query.eq('status', 'APPROVED');
            if (onlyWithCertificate) {
                query = query.not('federation_id', 'is', null).neq('federation_id', '');
            }
        }
    }

    const { data, count, error } = await query
        .range(from, to)
        .order('created_at', { ascending: false });

    if (error) throw error;

    const academyIds = data?.map(a => a.id) || [];
    const { data: reqs } = await supabase
        .from('academy_change_requests')
        .select('*')
        .in('academy_id', academyIds)
        .eq('status', 'PENDING');

    const mapped: AcademyWithProfile[] = data ? await Promise.all(data.map(async (a: any) => {
        const profile = Array.isArray(a.owner_profile) ? a.owner_profile[0] : a.owner_profile;
        const pending = reqs?.find(r => r.academy_id === a.id);
        
        return {
            id: a.id,
            name: a.name,
            teamName: a.team_name,
            ownerId: a.owner_id,
            cnpj: a.cnpj,
            responsibleCpf: a.responsible_cpf,
            phone: a.phone,
            federationId: a.federation_id,
            status: a.status as RegistrationStatus,
            deleted: a.deleted,
            address: a.address,
            blackBeltCertificate: {
                url: undefined,
                status: a.doc_certificate_status || (a.certificate_url ? DocumentStatus.PENDING : DocumentStatus.MISSING),
                rejectionReason: a.doc_certificate_reason
            },
            identityDocument: {
                url: undefined,
                status: a.doc_identity_status || (a.identity_url ? DocumentStatus.PENDING : DocumentStatus.MISSING),
                rejectionReason: a.doc_identity_reason
            },
            ownerProfile: profile ? {
                fullName: profile.full_name,
                email: profile.email,
                dob: profile.dob,
                cpf: profile.cpf,
                federationId: profile.federation_id
            } : undefined,
            pendingChangeRequest: pending ? {
                id: pending.id,
                academyId: pending.academy_id,
                oldData: pending.old_data,
                newData: pending.new_data,
                status: pending.status as any,
                createdAt: pending.created_at
            } : undefined
        };
    })) : [];

    return {
        data: mapped,
        total: count || 0
    };
  },

  async searchAcademyTransferCandidates(searchTerm: string, signal?: AbortSignal) {
    const term = searchTerm.trim();
    if (!term) return [] as AcademyTransferCandidate[];

    const escapedTerm = term.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
    const select = 'id, full_name, email';
    let queries = [
        supabase.from('profiles').select(select).ilike('full_name', `%${escapedTerm}%`).limit(10),
        supabase.from('profiles').select(select).ilike('email', `%${escapedTerm}%`).limit(10),
        supabase.from('profiles').select(select).ilike('cpf', `%${escapedTerm}%`).limit(10)
    ];

    if (/^[0-9]+$/.test(term) && Number.isSafeInteger(Number(term))) {
        queries.push(supabase.from('profiles').select(select).eq('federation_id', Number(term)).limit(10));
    }

    if (signal) {
        queries = queries.map(query => query.abortSignal(signal));
    }

    const results = await Promise.all(queries);
    const firstError = results.find(result => result.error)?.error;
    if (firstError) throw firstError;

    const candidates = new Map<string, AcademyTransferCandidate>();
    results.forEach(result => {
        (result.data || []).forEach((profile: any) => {
            candidates.set(profile.id, {
                id: profile.id,
                fullName: profile.full_name,
                email: profile.email
            });
        });
    });

    return Array.from(candidates.values()).slice(0, 10);
  },

  async transferAcademyOwnership(academyId: string, newOwnerId: string, reason: string, signal?: AbortSignal) {
    const result = await safeDbCall(async (operationSignal) => {
        let query = supabase.rpc('admin_transfer_academy', {
            p_academy_id: academyId,
            p_new_owner_id: newOwnerId,
            p_reason: reason
        });
        if (operationSignal) query = query.abortSignal(operationSignal);

        const { data, error } = await query;
        const transfer = Array.isArray(data) ? data[0] : data;
        const mappedTransfer = transfer ? {
            transferId: transfer.transfer_id,
            academyId: transfer.academy_id,
            academyName: transfer.academy_name,
            previousOwnerId: transfer.previous_owner_id,
            previousOwnerName: transfer.previous_owner_name,
            newOwnerId: transfer.new_owner_id,
            newOwnerName: transfer.new_owner_name,
            administratorId: transfer.administrator_id,
            administratorName: transfer.administrator_name,
            reason: transfer.reason,
            certificatesReassigned: transfer.certificates_reassigned,
            transferredAt: transfer.transferred_at
        } : null;
        return { data: mappedTransfer as AcademyTransferResult | null, error };
    }, { label: 'admin-transfer-academy', retries: 1, signal });

    if (result.error) throw result.error;
    if (!result.data) throw new Error('A transferência não retornou resultado.');
    return result.data;
  },

  async updateAcademyDocumentStatus(academyId: string, type: string, status: DocumentStatus, reason?: string) {
    const fieldMap: any = { 
        blackBeltCertificate: 'doc_certificate_status', 
        identityDocument: 'doc_identity_status' 
    };
    const reasonMap: any = { 
        blackBeltCertificate: 'doc_certificate_reason', 
        identityDocument: 'doc_identity_reason' 
    };
    
    const updates: any = { [fieldMap[type]]: status };
    if (reason) updates[reasonMap[type]] = reason;
    
    const { error } = await supabase.from('academies').update(updates).eq('id', academyId);
    if (error) throw error;
    return true;
  },

  async approveAcademy(academyId: string) {
    const { error } = await supabase
        .from('academies')
        .update({ status: 'APPROVED' })
        .eq('id', academyId);
    
    if (error) throw error;
    return true;
  },

  async approveAcademyUpdate(requestId: string, academyId: string, newData: any) {
    const { error: updateError } = await supabase
        .from('academies')
        .update(newData)
        .eq('id', academyId);
    
    if (updateError) throw updateError;

    const { error: reqError } = await supabase
        .from('academy_change_requests')
        .update({ status: 'APPROVED' })
        .eq('id', requestId);
    
    if (reqError) throw reqError;
    
    return true;
  },

  async deleteAcademy(academyId: string) {
    const { error } = await supabase
        .from('academies')
        .update({ deleted: 'yes' })
        .eq('id', academyId);
    
    if (error) throw error;
    return true;
  },

  async restoreAcademy(academyId: string) {
    const { error } = await supabase
        .from('academies')
        .update({ deleted: 'no' })
        .eq('id', academyId);
    
    if (error) throw error;
    return true;
  }
};