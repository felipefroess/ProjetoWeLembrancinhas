import { NextRequest, NextResponse } from 'next/server';
import { isAuthenticated } from '@/lib/auth';
import { getStoreSettings, updateStoreSettings, isMaintenanceEnvActive } from '@/lib/storeSettingsStore';

export async function GET(request: NextRequest) {
  request.nextUrl.searchParams.get('t');
  try {
    const settings = await getStoreSettings();
    return NextResponse.json(
      { success: true, settings, envMaintenanceActive: isMaintenanceEnvActive() },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0',
          'Pragma': 'no-cache',
          'Expires': '0',
        },
      }
    );
  } catch (error) {
    console.error('Erro na API de store-settings (GET):', error);
    return NextResponse.json(
      { success: false, error: 'Erro ao buscar configurações da loja.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ success: false, error: 'Não autorizado.' }, { status: 401 });
  }
  try {
    const body = await request.json();
    const { applyLeadTimeToAllProducts, ...updates } = body;

    const result = await updateStoreSettings(updates, Boolean(applyLeadTimeToAllProducts));

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error || 'Erro ao salvar configurações.' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      settings: result.settings,
      message: result.warning || 'Configurações da loja atualizadas com sucesso!',
    });
  } catch (error) {
    console.error('Erro na API de store-settings (POST):', error);
    return NextResponse.json(
      { success: false, error: 'Erro ao processar atualização das configurações.' },
      { status: 500 }
    );
  }
}
