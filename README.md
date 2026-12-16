# NeuroConflux

[Interactive project site](https://neuroconflux.github.io/) for any-to-any translation across EEG, MEG, fMRI, images and text.

## Explore

- **Translation** compares predictions to recordings for six stimuli and six directions. Choose a thumbnail to lock the stimulus or choose Default for the selected example in each direction.
- **Method** illustrates single and multi-source paths through shared coordinates.
- **Decoding** pairs images and captions for each stimulus. Select Direct, either intermediate modality or [Compare all paths](https://neuroconflux.github.io/?sample=fmri-granola&view=compare#decoding). Images and text use separate runs. The ranked list always uses direct retrieval.
- **Fusion** compares individual and joint image and text inputs.
- **Results** explains the evaluation protocols for the displayed measurements.

The examples use saved predictions. The EEG and MEG maps show sensor values on a template head. The fMRI positions represent the first three principal components of voxel response profiles across training images. They have no anatomical interpretation.

## Run locally

Open \`index.html\` in a browser or run \`python3 -m http.server 8000 --bind 127.0.0.1\` from the repository root. No build, training or server-side inference is required.

## Credits

The site uses THINGS stimuli and recordings, a FreeSurfer template, MNE sensor layouts, and the THINGS-MEG CTF reference helmet. Template surfaces are available via [Nilearn](https://nilearn.github.io/stable/modules/description/fsaverage5.html). See the [THINGS initiative](https://things-initiative.org/) and [THINGS-MEG](https://openneuro.org/datasets/ds004212) for original data and terms. Original stimuli and third-party material remain subject to their respective licenses.

DM Sans and Manrope font licenses are in \`assets/\`. Additional notices are in \`THIRD_PARTY_LICENSES.txt\`. The presentation takes inspiration from [NeuroPlato](https://neuroplato.github.io/).
