import { BuildingTable, buildingTableBuffers, cloneBuildingTable } from "../buildingTable"
import type { LayerId } from "../layers"
import { cloneRoadTable, RoadTable, roadTableBuffers } from "../roadTable"
import { cloneWaterTable, WaterTable, waterTableBuffers } from "../waterTable"
import type { TinMesh } from "../terrainData"
import type { TerrainMode } from "../webgpu/terrainRenderer"
import type { GreenExport, GreenFaceRange } from "./greenExport"
import type { SkpUnits } from "./skpUnits"
import { encodeStlHeader } from "./stl"
import type { StlExportRequest, StlExportResponse } from "./stl.worker"

/** esbuild 가 src/export/stl.worker.ts 를 별도 entry 로 묶어 내는 파일. dist/index.js 기준 상대 경로 */
const STL_WORKER_URL = "export/stl.worker.js"

/**
 * 내보낼 메쉬. 건물 레이어는 table(건물 표)을 함께 주면 SKP·3DM·GLB 가 건물마다 그룹과 속성을 만들고, 도로 레이어는 roadTable(도로 표)을
 * 함께 주면 이은 중심선마다 그룹과 속성을 만든다(도로 메쉬는 지형 평면 그대로라 Worker 가 띄움·계단화를 한다). 지형은 greenRanges(녹지 분류 범위,
 * 삼각형 단위)를 함께 주면 SKP·3DM·GLB 가 분류별 재질로 나눈다(녹지를 내보낼 때만 runExport 가 남긴다). 다른 형식은 무시한다
 */
export type ExportMesh = TinMesh & { table?: BuildingTable; roadTable?: RoadTable; waterTable?: WaterTable; greenRanges?: GreenFaceRange[] }

/** 내보낼 레이어별 메쉬. null 이면 그 레이어는 뺀다. 모두 같은 원점이어야 한다 */
export type LayerMeshes = Record<LayerId, ExportMesh | null>

/** 내보내기 공통 옵션 */
export type ExportOptions = {
    /** 지형을 "tin" 이면 삼각형 그대로, "stepped" 면 화면과 같은 계단형으로 변환해 적는다 */
    mode: TerrainMode
    /** stepped 일 때 층 간격(m) */
    step: number
    /** 진행률(0 ~ 1) */
    onProgress?: (ratio: number) => void
    /** 녹지를 담을 때 분류별 이름·색·출처(지형 greenRanges 와 함께). 없으면 지형은 한 재질 */
    green?: GreenExport
    /** SKP 가 선언하는 표시 단위(길이·면적·부피). SKP 만 쓰고, 없으면 기본값(skpUnits.ts) */
    skpUnits?: SkpUnits
}

/** 원본 mesh 는 호출자가 계속 쓰므로 slice() 사본을 만들고, 그 버퍼를 transfer 목록에 모은다 */
export const copyLayerMeshes = (layers: LayerMeshes, transfer: ArrayBuffer[]): LayerMeshes => {
    const out = {} as LayerMeshes
    for (const id of Object.keys(layers) as LayerId[]) {
        const mesh = layers[id]
        if (!mesh) {
            out[id] = null
            continue
        }
        const c: ExportMesh = { origin: mesh.origin, positions: mesh.positions.slice(), indices: mesh.indices.slice() }
        transfer.push(c.positions.buffer as ArrayBuffer, c.indices.buffer as ArrayBuffer)
        if (mesh.table) {
            c.table = cloneBuildingTable(mesh.table)
            transfer.push(...buildingTableBuffers(c.table))
        }
        if (mesh.roadTable) {
            c.roadTable = cloneRoadTable(mesh.roadTable)
            transfer.push(...roadTableBuffers(c.roadTable))
        }
        if (mesh.waterTable) {
            c.waterTable = cloneWaterTable(mesh.waterTable)
            transfer.push(...waterTableBuffers(c.waterTable))
        }
        if (mesh.greenRanges) c.greenRanges = mesh.greenRanges.map((r) => ({ ...r }))
        out[id] = c
    }
    return out
}

/**
 * 레이어 메쉬들을 Worker 에서 바이너리 STL 하나로 만든다.
 *
 * @param layers 레이어별 메쉬(원점 기준 좌표). 적어도 하나는 있어야 한다
 * @returns promise(STL Blob), cancel(Worker 종료. 이후 promise 는 끝나지 않는다)
 */
export const exportStlInWorker = (layers: LayerMeshes, options: ExportOptions) => {
    const origin = Object.values(layers).find((m) => m)?.origin
    if (!origin) throw new Error("내보낼 레이어가 없음")
    const worker = new Worker(STL_WORKER_URL)
    const stop = () => {
        worker.onmessage = null
        worker.onerror = null
        worker.terminate()
    }
    const promise = new Promise<Blob>((resolve, reject) => {
        const parts: ArrayBuffer[] = []
        let triangles = 0
        worker.onmessage = (e: MessageEvent<StlExportResponse>) => {
            const msg = e.data
            if (msg.type === "part") {
                parts.push(msg.buffer)
                triangles += msg.triangles
            } else if (msg.type === "progress") {
                options.onProgress?.(msg.ratio)
            } else {
                stop()
                resolve(new Blob([encodeStlHeader(triangles, origin), ...parts], { type: "model/stl" }))
            }
        }
        worker.onerror = (e) => {
            stop()
            reject(new Error(`STL 생성 Worker 오류: ${e.message}`))
        }
        const transfer: ArrayBuffer[] = []
        const request: StlExportRequest = { layers: copyLayerMeshes(layers, transfer), mode: options.mode, step: options.step }
        worker.postMessage(request, transfer)
    })
    return { promise, cancel: stop }
}
